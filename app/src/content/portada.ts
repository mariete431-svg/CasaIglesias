// Datos fijos de la portada (proyectos y precios). Los usa la web y también scripts/publicar.mjs,
// que escribe el mismo texto dentro del HTML para que lo lean todos los buscadores.
// Los textos de cada paquete y proyecto están en el diccionario de cada idioma, en el mismo orden.

export type Kind = "web" | "reservas" | "marca";

// «shot»: capturas reales de cada web en public/proyectos/<shot>.webp (ordenador) y <shot>-movil.webp (móvil).
// Para actualizar una captura, sustituye esos dos archivos por otros del mismo tamaño (1200×750 y 360×720).
export const PROJECTS: { name: string; key: "brizna" | "obra" | "garaje" | "zona" | "casa"; to: string; kinds: Kind[]; shot?: string; sample?: boolean }[] = [
  { name: "Brizna", key: "brizna", to: "https://brizna.shop/", kinds: ["web", "marca"], shot: "brizna" },
  { name: "ZONA 4", key: "zona", to: "https://mariete431-svg.github.io/zona4/", kinds: ["web", "reservas"], shot: "zona", sample: true },
  { name: "Garaje Nueve", key: "garaje", to: "https://mariete431-svg.github.io/portfolio/garaje-nueve/", kinds: ["web", "reservas"], shot: "garaje", sample: true },
  { name: "Obra Clara", key: "obra", to: "https://mariete431-svg.github.io/portfolio/obra-clara/", kinds: ["web"], shot: "obra", sample: true },
  { name: "Casa Iglesias", key: "casa", to: "#inicio", kinds: ["web", "marca", "reservas"] },
];

// Precios (sin IGIC). Cambiados el 10/12/2026: más bajos y con la web Express de entrada.
export const PACK_PRICES: { kind: Kind; price: number }[] = [{ kind: "web", price: 99 }, { kind: "web", price: 190 }, { kind: "web", price: 290 }, { kind: "reservas", price: 490 }];
export const BRAND_PRICES = [90, 190, 390];
// Extras en el mismo orden que «extras» de cada idioma: página, inglés, ficha de Google, carta QR, kit de reseñas QR.
// Desde QR_FROM empiezan los servicios con QR, que la portada enseña aparte («QR para tu local»).
export const EXTRA_PRICES = [40, 90, 40, 80, 30];
export const QR_FROM = 3;

// Miles con punto también en 4 cifras (1.290 €), como en el panel y los presupuestos
export const euros = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;

// WhatsApp de Casa Iglesias: a este número llegan los presupuestos de la sección de precios.
// Formato internacional sin «+» ni espacios (34 = España).
export const WHATSAPP = "34691886942";

// Qué se pregunta en el presupuesto de cada plan (los textos están en «quote» de cada idioma)
export type PlanId = "express" | "esencial" | "negocio" | "reservas" | "marcaBasica" | "marcaCompleta" | "pack";
export type QuestionId = "sector" | "current" | "brand" | "pages" | "booking" | "naming" | "style" | "uses" | "extras" | "when";
export const WEB_PLANS: PlanId[] = ["express", "esencial", "negocio", "reservas"];
export const BRAND_PLANS: PlanId[] = ["marcaBasica", "marcaCompleta", "pack"];
export const QUOTE_FLOW: Record<PlanId, QuestionId[]> = {
  express: ["sector", "current", "extras", "when"],
  esencial: ["sector", "current", "brand", "extras", "when"],
  negocio: ["sector", "current", "brand", "pages", "extras", "when"],
  reservas: ["sector", "current", "booking", "brand", "extras", "when"],
  marcaBasica: ["sector", "naming", "style", "uses", "when"],
  marcaCompleta: ["sector", "naming", "style", "uses", "when"],
  pack: ["sector", "current", "naming", "style", "pages", "when"],
};
export const MULTI: QuestionId[] = ["pages", "booking", "style", "uses", "extras"];
export const MAINTENANCE_PRICE = 15;

// «Lo que hago» (justo debajo del inicio): todos los servicios con su precio «desde», sacado de las listas de arriba
// para que nunca se desajusten. «to»: adónde lleva el botón (sección de la portada) o «wa» para abrir WhatsApp.
export type ServiceKey = "express" | "web" | "reservas" | "carta" | "resenas" | "google" | "marca" | "ingles" | "mantenimiento";
export const SERVICES: { key: ServiceKey; price: number; monthly?: boolean; to: string }[] = [
  { key: "express", price: PACK_PRICES[0]!.price, to: "#precios" },
  { key: "web", price: PACK_PRICES[2]!.price, to: "#precios" },
  { key: "reservas", price: PACK_PRICES[3]!.price, to: "#precios" },
  { key: "carta", price: EXTRA_PRICES[3]!, to: "#carta-qr" },
  { key: "resenas", price: EXTRA_PRICES[4]!, to: "wa" },
  { key: "google", price: EXTRA_PRICES[2]!, to: "wa" },
  { key: "marca", price: BRAND_PRICES[0]!, to: "#precios" },
  { key: "ingles", price: EXTRA_PRICES[1]!, to: "wa" },
  { key: "mantenimiento", price: MAINTENANCE_PRICE, monthly: true, to: "wa" },
];
