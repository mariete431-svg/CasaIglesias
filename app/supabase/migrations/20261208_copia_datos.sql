-- Copia de seguridad de todos los datos de la web, para el botón «Descargar copia» del panel /admin.
-- Supabase gratis no guarda copias: Mario se descarga una al mes. Solo funciona con su sesión (is_admin).
-- oficina_ajustes se deja fuera porque puede guardar claves.
create or replace function public.copia_datos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r record;
  filas jsonb;
  copia jsonb := jsonb_build_object('fecha', now(), 'proyecto', 'casaiglesias.es');
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename <> 'oficina_ajustes' order by tablename loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from public.%I t', r.tablename) into filas;
    copia := copia || jsonb_build_object(r.tablename, filas);
  end loop;
  return copia;
end;
$$;

revoke execute on function public.copia_datos() from public, anon;
grant execute on function public.copia_datos() to authenticated;
