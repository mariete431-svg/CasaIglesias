-- Auditoría final (SEC-07): la sección de opiniones ya no está en la web.
-- 1) Los visitantes ya no pueden escribir comentarios (no hay formulario que lo use).
-- 2) Los visitantes solo pueden leer las columnas públicas de los comentarios aprobados;
--    ip_hash, approved y photo_consent dejan de ser visibles sin sesión.
-- El administrador (sesión iniciada) sigue igual.
-- Para volver atrás: recrear la política de inserción y `grant insert on public.comments to anon;`.
drop policy if exists "Visitantes: escribir comentarios (quedan pendientes)" on public.comments;
revoke insert, update, references on public.comments from anon;
revoke select on public.comments from anon;
grant select (id, name, message, created_at, sector, photo_url) on public.comments to anon;
