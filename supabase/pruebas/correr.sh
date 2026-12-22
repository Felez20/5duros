#!/bin/sh
# Prueba las migraciones y las reglas de acceso en un PostgreSQL local.
set -e
cd "$(dirname "$0")/.."
su postgres -c "dropdb --if-exists p; createdb p"
for f in pruebas/00_simular_supabase.sql migrations/20261222_01_kakebos_y_miembros.sql pruebas/01_compatible.sql migrations/20261222_02_acceso_por_kakebo.sql migrations/20261222_03_cerrar_disparador.sql pruebas/02_casa.sql pruebas/03_acceso.sql; do
  echo "== $f"
  su postgres -c "psql -q -X -v ON_ERROR_STOP=1 -d p -f $PWD/$f"
done
echo "TODAS LAS PRUEBAS PASAN"
