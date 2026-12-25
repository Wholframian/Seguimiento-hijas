-- Añade el tipo de registro «Sacaleches» (pump).
-- Ejecutar una sola vez en Supabase > SQL Editor si la base de datos se creó antes del 25/12/2026.
alter table public.entries drop constraint if exists entries_kind_check;
alter table public.entries add constraint entries_kind_check
  check (kind in ('feed','pump','sleep','diaper','bath','temperature','medicine','health','growth','note'));
