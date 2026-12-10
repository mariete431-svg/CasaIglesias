import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/config";

// Base de datos de Mario (dirección y clave pública en src/config.ts).
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY,
);

/**
 * Cliente "de visitante": nunca usa la sesión de administrador.
 * Los comentarios y las reservas solo están abiertos al público (rol anon) en la base de datos,
 * así que con la sesión de Mario abierta devolverían una lista vacía.
 */
export const publicClient = createClient(
  SUPABASE_URL,
  SUPABASE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "sb-publico" } },
);

/** ¿La sesión abierta en este navegador es la de un administrador? */
export async function isAdminSession() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  const { data: ok, error } = await supabase.rpc("is_admin");
  return !error && ok === true;
}

/** Funciones públicas de reserva en la base de datos de Mario. */
export const bookingClient = publicClient;
