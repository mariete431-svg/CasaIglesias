import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useLocalize, useT } from "@/i18n";
import { getConsent, onConsent, setConsent } from "@/lib/consent";

/* Aviso de cookies: solo pregunta por la estadística propia de visitas.
   «Aceptar» y «Rechazar» tienen el mismo tamaño y peso, y la web funciona igual con cualquiera de los dos.
   Se puede volver a abrir con el enlace «Cookies» del pie de página. */
export default function CookieNotice() {
  const t = useT().cookies;
  const local = useLocalize();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => getConsent() === null);

  useEffect(() => onConsent(v => setOpen(v === "abrir")), []);

  if (!open || pathname.startsWith("/admin")) return null;
  const choose = (v: "si" | "no") => { setConsent(v); setOpen(false); };
  return <section className="ci-cookies" aria-label={t.label}>
    <h2>{t.title}</h2>
    <p>{t.text} <Link to={local("/privacidad") + "#cookies"}>{t.more}</Link></p>
    <div className="ci-cookies-actions">
      <button type="button" onClick={() => choose("no")}>{t.reject}</button>
      <button type="button" onClick={() => choose("si")}>{t.accept}</button>
    </div>
  </section>;
}
