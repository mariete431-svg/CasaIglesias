-- Privacidad (8 dic 2026): aviso de cookies, tiempo en la página con permiso,
-- boletín con doble confirmación y borrado automático de datos antiguos.

-- 1) Visitas: si la persona acepta el aviso, se apunta también cuánto tiempo se queda y hasta dónde baja.
alter table public.page_views
  add column if not exists consent boolean not null default false,
  add column if not exists uid text check (char_length(uid) <= 24),
  add column if not exists secs int check (secs between 0 and 7200),
  add column if not exists scroll smallint check (scroll between 0 and 100);
create index if not exists page_views_uid_idx on public.page_views (uid) where uid is not null;

-- Solo actualiza visitas con permiso, de las últimas 6 horas y con el código al azar de esa misma visita.
create or replace function public.visita_tiempo(p_uid text, p_secs int, p_scroll int) returns void
language sql security definer set search_path to ''
as $$
  update public.page_views
     set secs = greatest(coalesce(secs, 0), least(greatest(p_secs, 0), 7200)),
         scroll = greatest(coalesce(scroll, 0), least(greatest(p_scroll, 0), 100))
   where uid = p_uid and consent and char_length(p_uid) between 8 and 24
     and created_at > now() - interval '6 hours';
$$;
revoke all on function public.visita_tiempo(text, int, int) from public;
grant execute on function public.visita_tiempo(text, int, int) to anon, authenticated;

-- 2) Boletín con doble confirmación: solo recibe el boletín quien pulsa el enlace del email.
alter table public.subscribers add column if not exists confirmed_at timestamptz;
-- Quien ya estaba apuntado antes de este cambio se da por confirmado
update public.subscribers set confirmed_at = coalesce(welcomed_at, created_at) where confirmed_at is null;

-- 3) Borrado automático (cada noche a las 3:45):
--    cuestionarios a los 2 meses; reuniones 12 meses después de su fecha;
--    apuntados al boletín que no confirmaron en 30 días; huella de conexión del boletín a los 30 días.
--    Los mensajes de contacto se añaden después (20261208_privacidad_contacto.sql), cuando Mario haya copiado los antiguos.
select cron.schedule('privacidad-limpieza', '45 3 * * *', $$
  delete from public.briefs where created_at < now() - interval '2 months';
  delete from public.bookings where starts_at < now() - interval '12 months';
  delete from public.subscribers where confirmed_at is null and created_at < now() - interval '30 days';
  update public.subscribers set ip_hash = null where ip_hash is not null and created_at < now() - interval '30 days';
$$);
