-- Kakebos compartidos, paso 2: el acceso se decide por Kakebo, no por cuenta.
-- Se aplica a la vez que se publica la versión de la app con Kakebos: la
-- versión anterior deja de sincronizar hasta que se actualiza (sus datos
-- siguen en el dispositivo y se suben al actualizar).

alter table public.registros alter column kakebo_id set not null;
alter table public.registros drop constraint registros_pkey;
alter table public.registros add primary key (kakebo_id, tabla, id);
create index registros_user on public.registros(user_id);

drop policy "leer los propios" on public.registros;
drop policy "crear los propios" on public.registros;
drop policy "cambiar los propios" on public.registros;
create policy "leer los de mis kakebos" on public.registros for select to authenticated
  using (privado.es_miembro(kakebo_id));
create policy "crear en mis kakebos" on public.registros for insert to authenticated
  with check ((select auth.uid()) = user_id and privado.es_miembro(kakebo_id));
create policy "cambiar los de mis kakebos" on public.registros for update to authenticated
  using (privado.es_miembro(kakebo_id)) with check (privado.es_miembro(kakebo_id));
