# Nube (Supabase)

Cambios de la base de datos y de la función de avisos, guardados aquí para que
queden documentados y se puedan probar antes de aplicarlos.

- `migrations/`: cambios de la base de datos, en orden.
  - `20261222_01_kakebos_y_miembros.sql`: Kakebos y miembros. Compatible con la versión anterior de la app.
  - `20261222_02_acceso_por_kakebo.sql`: el acceso pasa a decidirse por Kakebo. Se aplica a la vez que se publica la app con Kakebos.
  - `20261222_03_cerrar_disparador.sql`: el disparador de registros no se puede llamar desde la API.

Las tres están aplicadas en la nube desde el 22/12/2026.
- `functions/avisos/`: avisos de cada mañana, con los de todos los Kakebos de cada persona.
- `pruebas/`: prueba las migraciones y las reglas de acceso en un PostgreSQL local (`sh supabase/pruebas/correr.sh`, como superusuario). Comprueba, entre otras cosas, que nadie lee ni cambia el Kakebo personal de otra persona.

Crear el Kakebo de casa (una vez, cuando las dos cuentas existen):

```sql
with k as (insert into public.kakebos (nombre, color, compartido) values ('Casa', '#4f7a5a', true) returning id)
insert into public.miembros (kakebo_id, user_id, nombre)
select k.id, u.id, m.nombre from k, auth.users u join public.miembros m on m.user_id = u.id and m.personal
where lower(u.email) in ('correo1', 'correo2');
```
