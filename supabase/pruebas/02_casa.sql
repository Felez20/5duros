-- Kakebo de casa con Miquel y su mujer (datos de prueba locales).
insert into public.kakebos (id, nombre, color, compartido) values ('aaaaaaaa-0000-0000-0000-00000000ca5a', 'Casa', '#4f7a5a', true);
insert into public.miembros (kakebo_id, user_id, nombre) values
  ('aaaaaaaa-0000-0000-0000-00000000ca5a', '3e952ba3-a772-486c-8f4e-ac63a6c50421', 'Miquel'),
  ('aaaaaaaa-0000-0000-0000-00000000ca5a', 'bbbbbbbb-0000-0000-0000-000000000002', 'Ella');
