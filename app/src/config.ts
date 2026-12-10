// Datos de contacto y conexiones de Casa Iglesias: UN SOLO SITIO para cambiarlos.
// Los usan la web (React), scripts/publicar.mjs (páginas para Google) y la vigilancia de GitHub.
// Si cambia el correo, el WhatsApp, el Instagram o la base de datos, se cambia aquí y nada más.
// (Excepciones que no pueden leer este archivo: app/index.html y public/robots.txt llevan el dominio escrito.)

/** Dirección de la web, con barra final. */
export const SITE_URL = "https://casaiglesias.es/";

/** Correo público del estudio. */
export const EMAIL = "hola@casaiglesias.es";

/** WhatsApp en formato internacional sin «+» ni espacios (34 = España). A este número llegan los presupuestos. */
export const WHATSAPP = "34691886942";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP}`;

export const INSTAGRAM_URL = "https://www.instagram.com/casaiglesias.studio/";

/** Base de datos (Supabase). La clave «publishable» es pública a propósito:
 *  los datos están protegidos por las reglas (RLS) de la base de datos. */
export const SUPABASE_URL = "https://uaojfcqpdngoqpjrmttx.supabase.co";
export const SUPABASE_KEY = "sb_publishable_ZB2XOPmn8io8Dd92r2JzLw_QlrTTI5q";
