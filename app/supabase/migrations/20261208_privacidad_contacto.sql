-- PENDIENTE: aplicar solo cuando Mario confirme que ya ha copiado los mensajes de contacto antiguos.
-- Añade al borrado nocturno los mensajes de contacto con más de 2 meses.
select cron.schedule('privacidad-limpieza', '45 3 * * *', $$
  delete from public.contact_messages where created_at < now() - interval '2 months';
  delete from public.briefs where created_at < now() - interval '2 months';
  delete from public.bookings where starts_at < now() - interval '12 months';
  delete from public.subscribers where confirmed_at is null and created_at < now() - interval '30 days';
  update public.subscribers set ip_hash = null where ip_hash is not null and created_at < now() - interval '30 days';
$$);
