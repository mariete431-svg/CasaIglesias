/** Permiso para la estadística de visitas (el aviso de cookies).
 *  "si" = la persona aceptó, "no" = la rechazó, null = todavía no ha elegido.
 *  Guardar la propia elección está permitido sin pedir permiso: es lo que evita volver a preguntar. */
export type Consent = "si" | "no" | null;

const KEY = "ci-cookies";
const EVENT = "ci-consent";

export function getConsent(): Consent {
  try { const v = localStorage.getItem(KEY); return v === "si" || v === "no" ? v : null; } catch { return null; }
}

export function setConsent(v: "si" | "no") {
  try {
    localStorage.setItem(KEY, v);
    // Si rechaza, se borra el número al azar que pudiera haber de antes
    if (v === "no") localStorage.removeItem("cv:id");
  } catch { /* sin almacenamiento: se tratará como «no ha elegido» */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: v }));
}

/** Vuelve a enseñar el aviso (enlace «Cookies» del pie de página). */
export function reopenConsent() {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: "abrir" }));
}

export function onConsent(fn: (v: Consent | "abrir") => void) {
  const h = (e: Event) => fn((e as CustomEvent).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}
