-- Tras el paso 1, la versión anterior de la app sigue funcionando.
create function pg_temp.como(u uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false), set_config('role', 'authenticated', false) $$;
create function pg_temp.comprobar(ok boolean, que text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FALLA: %', que; end if; raise notice 'ok: %', que; end $$;

select pg_temp.comprobar((select count(*) = 2 from registros where kakebo_id = (select kakebo_id from miembros where personal and user_id = '3e952ba3-a772-486c-8f4e-ac63a6c50421')), 'los registros de Miquel pasan a su Kakebo personal');
select pg_temp.como('3e952ba3-a772-486c-8f4e-ac63a6c50421');
-- La app anterior: upsert sin kakebo_id con onConflict user_id,tabla,id
insert into registros (tabla, id, datos, modificado) values ('gastos', 'g2', '{"id":"g2"}', now())
  on conflict (user_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
insert into registros (tabla, id, datos, modificado) values ('gastos', 'g1', '{"id":"g1","importe":999}', now())
  on conflict (user_id, tabla, id) do update set datos = excluded.datos, modificado = excluded.modificado;
select pg_temp.comprobar((select count(*) = 3 from registros), 'la app anterior lee y guarda lo suyo');
reset role;
select pg_temp.comprobar((select count(*) = 0 from registros where kakebo_id is null), 'lo nuevo sin Kakebo va al personal');
select pg_temp.comprobar((select (datos->>'importe') = '999' from registros where id = 'g1'), 'los cambios de la app anterior se guardan');
