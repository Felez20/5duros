-- Simula lo mínimo de Supabase para probar en un PostgreSQL local:
-- roles, esquema auth con users y auth.uid(), y el estado de la base de datos
-- de producción antes de los Kakebos compartidos (22/12/2026).
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;

create schema privado;
grant usage on schema privado to authenticated;
create table public.permitidos (email text primary key);
alter table public.permitidos enable row level security;
create function privado.cuenta_permitida() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.permitidos p join auth.users u on lower(u.email) = lower(p.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null) $$;

create table public.registros (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tabla text not null, id text not null, datos jsonb not null,
  modificado timestamptz not null, borrado boolean not null default false,
  servidor timestamptz not null default clock_timestamp(),
  primary key (user_id, tabla, id)
);
alter table public.registros enable row level security;
grant select, insert, update, delete on public.registros to authenticated;
create policy "solo cuentas permitidas" on public.registros as restrictive for all to authenticated
  using ((select privado.cuenta_permitida())) with check ((select privado.cuenta_permitida()));
create policy "leer los propios" on public.registros for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear los propios" on public.registros for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cambiar los propios" on public.registros for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create function public.registros_antes() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.modificado < old.modificado then return null; end if;
  new.servidor := clock_timestamp(); return new;
end $$;
create trigger registros_antes before insert or update on public.registros for each row execute function registros_antes();

-- Datos: Miquel (con registros), su mujer (permitida) y un intruso (no permitido).
insert into auth.users values
  ('3e952ba3-a772-486c-8f4e-ac63a6c50421', 'miquel@ejemplo.es', now()),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'ella@ejemplo.es', now()),
  ('cccccccc-0000-0000-0000-000000000003', 'intruso@ejemplo.es', now());
insert into public.permitidos values ('miquel@ejemplo.es'), ('ella@ejemplo.es');
insert into public.registros (user_id, tabla, id, datos, modificado) values
  ('3e952ba3-a772-486c-8f4e-ac63a6c50421', 'meses', '2027-01', '{"id":"2027-01","estado":"abierto"}', now()),
  ('3e952ba3-a772-486c-8f4e-ac63a6c50421', 'gastos', 'g1', '{"id":"g1","importe":1250}', now());
