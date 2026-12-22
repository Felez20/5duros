-- Kakebos compartidos, paso 1 (compatible con la versión anterior de la app).
-- Crea los Kakebos y sus miembros, añade kakebo_id a registros y pasa los
-- registros de cada cuenta a su Kakebo personal. No borra nada.

create table public.kakebos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  color text,
  compartido boolean not null default false,
  creado timestamptz not null default now()
);
create table public.miembros (
  kakebo_id uuid not null references public.kakebos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null default '',
  personal boolean not null default false,
  creado timestamptz not null default now(),
  primary key (kakebo_id, user_id)
);
create unique index miembros_un_personal on public.miembros(user_id) where personal;
create index miembros_user on public.miembros(user_id);

alter table public.kakebos enable row level security;
alter table public.miembros enable row level security;
revoke all on public.kakebos, public.miembros from anon, authenticated;
grant select on public.kakebos, public.miembros to authenticated;

create function privado.es_miembro(k uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m where m.kakebo_id = k and m.user_id = auth.uid());
$$;
revoke all on function privado.es_miembro(uuid) from public, anon;
grant execute on function privado.es_miembro(uuid) to authenticated;

create policy "solo cuentas permitidas" on public.kakebos as restrictive for all to authenticated
  using ((select privado.cuenta_permitida())) with check ((select privado.cuenta_permitida()));
create policy "ver mis kakebos" on public.kakebos for select to authenticated using (privado.es_miembro(id));
create policy "solo cuentas permitidas" on public.miembros as restrictive for all to authenticated
  using ((select privado.cuenta_permitida())) with check ((select privado.cuenta_permitida()));
create policy "ver miembros de mis kakebos" on public.miembros for select to authenticated using (privado.es_miembro(kakebo_id));

alter table public.registros add column kakebo_id uuid references public.kakebos(id) on delete cascade;
create index registros_kakebo_servidor on public.registros(kakebo_id, servidor);

-- Kakebo personal de una cuenta: lo crea si falta y le pasa sus registros sin Kakebo.
create function privado.kakebo_personal(u uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k uuid; correo text;
begin
  select m.kakebo_id into k from public.miembros m where m.user_id = u and m.personal;
  if k is null then
    select email into correo from auth.users where id = u;
    insert into public.kakebos(nombre) values ('Personal') returning id into k;
    insert into public.miembros(kakebo_id, user_id, nombre, personal)
      values (k, u, coalesce(initcap(split_part(correo, '@', 1)), ''), true);
    update public.registros set kakebo_id = k where user_id = u and kakebo_id is null;
  end if;
  return k;
end $$;
revoke all on function privado.kakebo_personal(uuid) from public, anon, authenticated;

-- La app la llama al entrar: devuelve los Kakebos de la cuenta (y crea el personal la primera vez).
create function public.mis_kakebos() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null or not privado.cuenta_permitida() then
    raise exception 'permission denied: cuenta no permitida';
  end if;
  perform privado.kakebo_personal(u);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', k.id, 'nombre', k.nombre, 'color', k.color, 'compartido', k.compartido, 'personal', yo.personal,
      'miembros', (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nombre', m.nombre) order by m.creado)
                   from public.miembros m where m.kakebo_id = k.id)
    ) order by yo.personal desc, k.creado)
    from public.miembros yo join public.kakebos k on k.id = yo.kakebo_id
    where yo.user_id = u), '[]'::jsonb);
end $$;
revoke all on function public.mis_kakebos() from public, anon;
grant execute on function public.mis_kakebos() to authenticated;

-- Al guardar: quien creó el registro y su Kakebo no cambian; lo que llegue sin
-- Kakebo (versión anterior de la app) va al personal de quien lo sube.
-- (security definer: puede crear el Kakebo personal; las reglas de acceso se
-- comprueban después, sobre la fila resultante)
create or replace function public.registros_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.modificado < old.modificado then
      return null; -- el cambio que llega es más antiguo: se ignora
    end if;
    new.user_id := old.user_id;
    new.kakebo_id := coalesce(old.kakebo_id, new.kakebo_id); -- solo se pone una vez
  elsif new.kakebo_id is null then
    new.kakebo_id := privado.kakebo_personal(new.user_id);
  end if;
  new.servidor := clock_timestamp();
  return new;
end $$;

-- Kakebo personal de las cuentas que ya existen, con sus registros.
select privado.kakebo_personal(id) from auth.users;
