// Final de cada artículo del blog: un bloque que conecta el consejo con el servicio que lo resuelve
// y tres artículos relacionados. Lo usan la web (BlogPostPage.tsx) y scripts/publicar.mjs
// (el HTML que leen Google y las IA), así que los dos dicen siempre lo mismo.
// Los precios salen de portada.ts: si cambian allí, cambian aquí solos.
import { BRAND_PRICES, EXTRA_PRICES, PACK_PRICES, euros } from "./portada.ts";
import { WHATSAPP } from "../config.ts";

export type CierreBlog = { eyebrow: string; title: string; text: string; whatsapp: string };

const precio = (n: number) => `${euros(n)} + IGIC`;

/** El servicio que encaja con el tema del artículo (por su primera etiqueta que tenga servicio). */
function servicio(tags: string[]) {
  const esencial = PACK_PRICES[1]!.price, reservas = PACK_PRICES[3]!.price, express = PACK_PRICES[0]!.price;
  if (tags.includes("Reservas")) return {
    title: "¿Quieres que tus clientes reserven solos?",
    text: `La web de Reservas lleva calendario de citas online y te avisa por email con cada reserva. ${precio(reservas)}, lista en una semana como mucho.`,
    tema: "la web con reservas online",
  };
  if (tags.includes("Marca")) return {
    title: "¿Tu negocio necesita una marca?",
    text: `Logo, colores y letras desde ${precio(BRAND_PRICES[0]!)}, con precio cerrado y archivos listos para usar en la web, las redes y el papel.`,
    tema: "la marca para mi negocio",
  };
  if (tags.includes("Google")) return {
    title: "¿Quieres salir mejor en Google?",
    text: `Te dejo configurada la ficha de Google Business por ${precio(EXTRA_PRICES[2]!)}. La web Esencial (${precio(esencial)}) ya la incluye y está preparada para salir bien en Google.`,
    tema: "salir mejor en Google",
  };
  return {
    title: "¿Necesitas una web para tu negocio?",
    text: `Webs con precio cerrado desde ${precio(express)}, listas en una semana como mucho. Hablas siempre con Mario, sin intermediarios.`,
    tema: "una web para mi negocio",
  };
}

export function cierreBlog(post: { title: string; tags: string[] }): CierreBlog {
  const s = servicio(post.tags);
  const msg = `Hola Mario, he leído «${post.title}» en tu blog y me interesa ${s.tema}.`;
  return { eyebrow: "CASA IGLESIAS · TENERIFE", title: s.title, text: s.text, whatsapp: `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}` };
}

export const CIERRE_BOTONES = { prices: "Ver precios", whatsapp: "Escríbeme por WhatsApp", related: "Sigue leyendo" };

/** Hasta 3 artículos del mismo tema (primero los que comparten más etiquetas; luego, los más nuevos). */
export function relacionados<P extends { slug: string; tags: string[]; date: string }>(post: P, all: P[], n = 3): P[] {
  const shared = (p: P) => p.tags.filter(t => post.tags.includes(t)).length;
  const main = post.tags[0];
  return all
    .filter(p => p.slug !== post.slug && shared(p) > 0)
    .sort((a, b) => Number(b.tags[0] === main) - Number(a.tags[0] === main) || shared(b) - shared(a) || b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
    .slice(0, n);
}
