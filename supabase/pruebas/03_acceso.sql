-- Reglas de acceso por Kakebo tras el paso 2.
\set M '''3e952ba3-a772-486c-8f4e-ac63a6c50421'''
\set E '''bbbbbbbb-0000-0000-0000-000000000002'''
\set I '''cccccccc-0000-0000-0000-000000000003'''
\set CASA '''aaaaaaaa-0000-0000-0000-00000000ca5a'''
create function pg_temp.como(u uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false), set_config('role', 'authenticated', false) $$;
create function pg_temp.comprobar(ok boolean, que text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FALLA: %', que; end if; raise notice 'ok: %', que; end $$;
-- Intenta una orden y devuelve true si la base de datos la rechaza o no cambia nada.
create function pg_temp.rechaza(sql text) returns boolean language plpgsql as $$
declare n int;
begin execute sql; get diagnostics n = row_count; return n = 0;
exception when insufficient_privilege or check_violation or others then return true; end $$;

create temp table ids as select
  (select kakebo_id from miembros where personal and user_id = :M) km,
  (select kakebo_id from miembros where personal and user_id = :E) ke;
grant select on ids to authenticated;

-- Ella entra por primera vez y guarda en su Kakebo y en Casa
select pg_temp.como(:E);
select pg_temp.comprobar((select jsonb_array_length(public.mis_kakebos()) = 2), 'ella ve 2 Kakebos: el suyo y Casa');
select pg_temp.comprobar((select bool_and(x->>'id' <> (select km::text from ids)) from jsonb_array_elements(public.mis_kakebos()) x), 'ella no ve el Kakebo personal de Miquel');
insert into registros (kakebo_id, tabla, id, datos, modificado) select ke, 'gastos', 'e1', '{"id":"e1","importe":500}', now() from ids;
insert into registros (kakebo_id, tabla, id, datos, modificado) values (:CASA, 'meses', '2027-01', '{"id":"2027-01","estado":"abierto"}', now());
insert into registros (kakebo_id, tabla, id, datos, modificado) values (:CASA, 'gastos', 'c1', '{"id":"c1","importe":3000}', now());
select pg_temp.comprobar((select count(*) = 0 from registros r, ids where r.kakebo_id = ids.km), 'ella no lee nada del Kakebo de Miquel');
select pg_temp.comprobar(pg_temp.rechaza(format('insert into registros (kakebo_id, tabla, id, datos, modificado) values (%L, ''gastos'', ''x'', ''{}'', now())', (select km from ids))), 'ella no puede crear en el Kakebo de Miquel');
select pg_temp.comprobar(pg_temp.rechaza(format('update registros set datos = ''{}'' , modificado = now() where kakebo_id = %L', (select km from ids))), 'ella no puede cambiar el Kakebo de Miquel');
select pg_temp.comprobar(pg_temp.rechaza(format('delete from registros where kakebo_id = %L', (select km from ids))), 'ella no puede borrar del Kakebo de Miquel');
select pg_temp.comprobar(pg_temp.rechaza(format('insert into registros (kakebo_id, user_id, tabla, id, datos, modificado) values (%L, %L, ''gastos'', ''y'', ''{}'', now())', (select ke from ids), :M)), 'ella no puede guardar haciéndose pasar por Miquel');
select pg_temp.comprobar(pg_temp.rechaza('insert into miembros (kakebo_id, user_id) select km, auth.uid() from ids'), 'ella no puede hacerse miembro del Kakebo de Miquel');
select pg_temp.comprobar(pg_temp.rechaza('update miembros set kakebo_id = (select km from ids) where user_id = auth.uid()'), 'ella no puede cambiar su pertenencia');
reset role;

-- Miquel: lee lo suyo y Casa, no lo de ella; cambia un gasto de Casa que creó ella
select pg_temp.como(:M);
select pg_temp.comprobar((select count(*) = 0 from registros r, ids where r.kakebo_id = ids.ke), 'Miquel no lee nada del Kakebo de ella');
select pg_temp.comprobar((select count(*) = 3 from registros r, ids where r.kakebo_id = ids.km), 'Miquel sigue leyendo sus 3 registros');
select pg_temp.comprobar((select count(*) = 2 from registros where kakebo_id = :CASA), 'Miquel lee lo que ella apuntó en Casa');
select pg_temp.comprobar(pg_temp.rechaza(format('update registros set datos = ''{}'', modificado = now() where kakebo_id = %L', (select ke from ids))), 'Miquel no puede cambiar el Kakebo de ella');
-- Mismo id de mes en su Kakebo y en Casa: no chocan
insert into registros (kakebo_id, tabla, id, datos, modificado) values (:CASA, 'gastos', 'c1', '{"id":"c1","importe":3500}', now() + interval '1 second')
  on conflict (kakebo_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
insert into registros (kakebo_id, tabla, id, datos, modificado) select km, 'meses', '2027-02', '{"id":"2027-02"}', now() from ids
  on conflict (kakebo_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
insert into registros (kakebo_id, tabla, id, datos, modificado) values (:CASA, 'meses', '2027-02', '{"id":"2027-02"}', now())
  on conflict (kakebo_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
-- Un cambio más antiguo no pisa al más reciente
insert into registros (kakebo_id, tabla, id, datos, modificado) values (:CASA, 'gastos', 'c1', '{"id":"c1","importe":1}', now() - interval '1 hour')
  on conflict (kakebo_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
reset role;
select pg_temp.comprobar((select (datos->>'importe') = '3500' and user_id = :E from registros where kakebo_id = :CASA and id = 'c1'), 'Miquel corrige un gasto de Casa; sigue constando que lo apuntó ella; lo antiguo no pisa');
select pg_temp.comprobar((select count(*) = 2 from registros where tabla = 'meses' and id = '2027-02'), 'el mismo mes existe en dos Kakebos sin chocar');

-- Cuenta no permitida y sin sesión: nada
select pg_temp.como(:I);
select pg_temp.comprobar((select count(*) = 0 from registros), 'una cuenta no permitida no lee nada');
select pg_temp.comprobar(pg_temp.rechaza('select public.mis_kakebos()'), 'una cuenta no permitida no obtiene Kakebos');
select pg_temp.comprobar(pg_temp.rechaza(format('insert into registros (kakebo_id, tabla, id, datos, modificado) values (%L, ''gastos'', ''z'', ''{}'', now())', 'aaaaaaaa-0000-0000-0000-00000000ca5a')), 'una cuenta no permitida no escribe en Casa');
reset role;
set role anon;
select pg_temp.comprobar(pg_temp.rechaza('select count(*) from registros'), 'sin sesión no se lee nada');
select pg_temp.comprobar(pg_temp.rechaza('select count(*) from kakebos'), 'sin sesión no se ven Kakebos');
reset role;
