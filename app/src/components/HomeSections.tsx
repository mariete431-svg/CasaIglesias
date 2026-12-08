import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, ArrowUpRight, AtSign, CalendarDays, FileText, Mail, MessageCircle, Plus } from "lucide-react";
import { Reveal, useMotionPreference } from "@/components/EditorialEffects";
import { BrandSeal } from "@/components/SiteChrome";
import { useToast } from "@/components/Toast";
import { loadSupabase } from "@/lib/asset";
import { useLang, useLocalize, useT } from "@/i18n";
import { WHATSAPP } from "@/content/portada";

const BookingChat = lazy(() => import("@/components/BookingChat").then(m => ({ default: m.BookingChat })));

export const INSTAGRAM_URL = "https://www.instagram.com/casaiglesias.studio/";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP}`;

/** «04 / Cómo trabajo»: cambia el número de los textos por el del orden real de la portada. */
export const sectionLabel = (raw: string, n: number) => `${String(n).padStart(2, "0")} / ${raw.replace(/^\s*\d+\s*\/\s*/, "")}`;

/** Rótulo de sección: «02 / PROYECTOS» con una línea fina. */
export function SectionHead({ label }: { label: string }) {
  return <Reveal><div className="ci-head"><span className="eyebrow">{label}</span><i aria-hidden="true" /></div></Reveal>;
}

/** Avisa una sola vez cuando la sección está cerca de la pantalla (para cargar cosas sin retrasar la portada). */
function useNear<T extends HTMLElement>(margin = "300px 0px") {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setNear(true); return; }
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) { setNear(true); observer.disconnect(); } }, { rootMargin: margin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, near] as const;
}

/* =========================================================
   04 · Cómo trabajo: los 5 pasos, con una línea amarilla que avanza al bajar
   ========================================================= */
export function Process({ label }: { label: string }) {
  const t = useT().process;
  const reduced = useMotionPreference();
  const listRef = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 85%", "end 55%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return <section id="como-trabajo" className="ci-section is-deep"><div className="ci-wrap">
    <SectionHead label={label} />
    <Reveal><div className="ci-intro"><h2>{t.title1}<br /><em>{t.titleEm}</em></h2><p>{t.intro}</p></div></Reveal>
    <ol ref={listRef} className="ci-process">
      <span className="ci-process-track" aria-hidden="true"><motion.span style={{ scaleX: reduced ? 1 : progress }} /></span>
      {t.steps.map((step, i) => <li key={step.title}><Reveal delay={i * .07}>
        <span className="ci-process-dot" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <span className="ci-process-time">{step.time}</span>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </Reveal></li>)}
    </ol>
  </div></section>;
}

/* =========================================================
   Herramienta gratis: crea tu CV (y tu portfolio)
   ========================================================= */
export function CvMagnet() {
  const t = useT().cv;
  const lang = useLang();
  const local = useLocalize();
  return <section id="crear-cv" className="ci-section is-deep"><div className="ci-wrap ci-cv">
    <Reveal><div>
      <span className="ci-pill"><i aria-hidden="true" />{t.pill}</span>
      <h2>{t.title1}<br /><em>{t.titleEm}</em></h2>
      <p className="ci-cv-text">{t.text}</p>
      <ul className="ci-stars">{t.points.map(x => <li key={x}>{x}</li>)}</ul>
      <Link className="ci-btn is-yellow" to={local("/crear-cv")} data-cursor={useT().cursor.create}>{t.cta} <ArrowUpRight /></Link>
      {lang === "es" && <p className="ci-cv-more">¿Haces fotos, dibujos, uñas, tatuajes o música? <Link to="/crear-portfolio/">Crea tu portfolio gratis</Link> y llévatelo en PDF o en imágenes para Instagram.</p>}
    </div></Reveal>
    <Reveal delay={.1}><Link to={local("/crear-cv")} className="ci-paper" aria-hidden="true" tabIndex={-1}>
      <span className="ci-paper-logo">{t.yourLogo}</span>
      <strong>{t.sampleName}</strong>
      <small>{t.sampleRole}</small>
      <i /><i /><i className="is-short" />
      <b>{t.experience}</b>
      <i /><i className="is-short" />
      <b>{t.education}</b>
      <i /><i className="is-short" />
      <span className="ci-paper-badge">PDF ↓</span>
    </Link></Reveal>
  </div></section>;
}

/* =========================================================
   07 · Preguntas frecuentes (funcionan también sin JavaScript)
   ========================================================= */
export function Faq({ label }: { label: string }) {
  const t = useT().faq;
  return <section id="preguntas" className="ci-section is-deep"><div className="ci-wrap">
    <SectionHead label={label} />
    <div className="ci-faq">
      <Reveal><div><h2>{t.title1}<br /><em>{t.titleEm}</em></h2><p className="ci-muted">{t.intro}</p><a className="ci-link" href="#contacto">{t.ask} <ArrowRight /></a></div></Reveal>
      <div className="ci-faq-list">{t.items.map(item => <details key={item.q}>
        <summary><span>{item.q}</span><span className="ci-faq-plus" aria-hidden="true"><Plus /></span></summary>
        <p>{item.a}</p>
      </details>)}</div>
    </div>
  </div></section>;
}

/* =========================================================
   Instagram: últimas publicaciones (servicio gratuito Behold)
   ========================================================= */
// Identificador del feed de Behold (behold.so → tu feed → "Feed ID"). Vacío = se enseña solo el enlace.
const BEHOLD_FEED_ID = "seeFyk5efICRESP1Mi3n";
type Post = { id: string; permalink: string; image: string; caption: string; album: boolean };

export function InstagramFeed() {
  const t = useT().insta;
  const [ref, near] = useNear<HTMLElement>("500px 0px");
  const [posts, setPosts] = useState<Post[] | null>(null);
  // Las fotos vienen de Instagram (ven la IP de quien visita): solo se cargan si la persona lo pide
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (!near || !wanted || !BEHOLD_FEED_ID) return;
    let active = true;
    fetch(`https://feeds.behold.so/${BEHOLD_FEED_ID}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        const list: Record<string, any>[] = Array.isArray(data) ? data : data?.posts ?? [];
        const clean = list.slice(0, 6).map(p => ({
          id: String(p.id),
          permalink: String(p.permalink ?? INSTAGRAM_URL),
          image: String(p.sizes?.medium?.mediaUrl ?? p.thumbnailUrl ?? p.mediaUrl ?? ""),
          caption: String(p.prunedCaption ?? p.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 140),
          album: p.mediaType === "CAROUSEL_ALBUM",
        })).filter(p => p.image);
        if (active) setPosts(clean);
      })
      .catch(() => { if (active) setPosts([]); });
    return () => { active = false; };
  }, [near, wanted]);

  return <section ref={ref} className="ci-section ci-insta"><div className="ci-wrap">
    <Reveal><div className="ci-insta-head">
      <a className="ci-insta-profile" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
        <BrandSeal size={60} />
        <span><span className="eyebrow">{t.label}</span><strong>@casaiglesias<em>.studio</em></strong></span>
      </a>
      <a className="ci-btn is-line" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><AtSign /> {t.follow}</a>
    </div></Reveal>
    {BEHOLD_FEED_ID && !wanted && <div className="ci-insta-load">
      <button type="button" className="ci-btn is-line" onClick={() => setWanted(true)}>{t.loadBtn}</button>
      <p>{t.loadText}</p>
    </div>}
    {BEHOLD_FEED_ID && wanted && posts?.length !== 0 && <div className="ci-insta-grid">
      {posts === null
        ? Array.from({ length: 6 }, (_, i) => <span key={i} className="ci-insta-card is-loading" aria-hidden="true" />)
        : posts.map(post => <a key={post.id} href={post.permalink} target="_blank" rel="noopener noreferrer" className="ci-insta-card">
          <img src={post.image} alt={post.caption || t.alt} loading="lazy" decoding="async" draggable={false} />
          {post.album && <span className="ci-insta-badge" aria-hidden="true">❐</span>}
          <span className="sr-only">{t.opens}</span>
        </a>)}
    </div>}
  </div></section>;
}

/* =========================================================
   Boletín: un consejo práctico al mes
   ========================================================= */
export function Newsletter() {
  const toast = useToast();
  const t = useT().newsletter;
  const tr = useT();
  const lang = useLang();
  const local = useLocalize();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 120) return toast(t.invalid, true);
    if (!consent) return toast(t.needConsent, true);
    if (trap) { setDone(true); return; }
    setSending(true);
    const { publicClient } = await loadSupabase();
    const { error } = await publicClient.from("subscribers").insert({ email: value, lang });
    setSending(false);
    // 23505 = ya estaba apuntado: para la persona es lo mismo
    if (error && error.code !== "23505") return toast(error.message.includes("too_many") ? t.tooMany : t.error, true);
    setDone(true);
  };

  return <section className="ci-newsletter"><div className="ci-wrap">
    <Reveal><div className="ci-news-card">
      <div>
        <span className="eyebrow">{t.label}</span>
        <h2>{t.title1}<br />{t.title2} <em>{t.titleEm}</em></h2>
        <p>{t.text}{t.note ? <> <strong>{t.note}</strong></> : null}</p>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {done
          ? <motion.p key="ok" className="ci-news-done" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{t.done(email.trim())}</motion.p>
          : <motion.form key="form" onSubmit={submit} noValidate exit={{ opacity: 0, y: -8 }}>
            <div className="ci-news-row">
              <label htmlFor="nl-email" className="sr-only">{t.emailLabel}</label>
              <input id="nl-email" type="email" autoComplete="email" maxLength={120} placeholder={t.emailPh} value={email} onChange={e => setEmail(e.target.value)} />
              <button type="submit" className="ci-btn is-dark" disabled={sending}>{sending ? t.joining : t.join} {!sending && <ArrowRight />}</button>
            </div>
            <div className="hp-field" aria-hidden="true"><label htmlFor="nl-website">{tr.reviews.trap}</label><input id="nl-website" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></div>
            <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} aria-required="true" /><span>{t.consent}<Link to={local("/privacidad")}>{tr.reviews.privacyLink}</Link>.</span></label>
          </motion.form>}
      </AnimatePresence>
    </div></Reveal>
  </div></section>;
}

/* =========================================================
   08 · Contacto: calendario a la vista o mensaje por email
   ========================================================= */
function ContactForm() {
  const toast = useToast();
  const t = useT().contact;
  const tr = useT();
  const local = useLocalize();
  const lang = useLang();
  const [form, setForm] = useState({ name: "", email: "", kind: "", message: "" });
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (key: keyof typeof form, value: string) => setForm(f => ({ ...f, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim(), email = form.email.trim(), message = form.message.trim();
    if (name.length < 2) return toast(t.errName, true);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast(t.errEmail, true);
    if (message.length < 5) return toast(t.errMsg, true);
    if (!consent) return toast(t.errConsent, true);
    if (trap) { setSent(true); return; }
    setSending(true);
    const { publicClient } = await loadSupabase();
    const { error } = await publicClient.from("contact_messages").insert({ name: name.slice(0, 80), email: email.slice(0, 120), kind: form.kind || null, message: message.slice(0, 1500), lang });
    setSending(false);
    if (error) return toast(error.message.includes("too_many") ? t.tooMany : t.error, true);
    setSent(true);
  };

  if (sent) { const [a, b, c] = t.sent(form.name.trim().split(" ")[0] ?? "", form.email.trim());
    return <div className="contact-sent" role="status"><span className="confirmation-check"><Mail strokeWidth={1.2} /></span><h3>{t.sentTitle} <em>{t.sentEm}</em></h3><p>{a}<strong>{b}</strong>{c}</p></div>; }

  return <form className="booking-form ci-contact-form" onSubmit={submit} noValidate>
    <div className="builder-two">
      <div className="form-row"><label htmlFor="ct-name">{t.name} <span aria-hidden="true">*</span></label><input id="ct-name" autoComplete="name" maxLength={80} value={form.name} onChange={e => set("name", e.target.value)} placeholder={t.namePh} /></div>
      <div className="form-row"><label htmlFor="ct-email">{t.email} <span aria-hidden="true">*</span></label><input id="ct-email" type="email" autoComplete="email" maxLength={120} value={form.email} onChange={e => set("email", e.target.value)} placeholder={t.emailPh} /></div>
    </div>
    <fieldset className="form-row kind-row"><legend>{t.kind} <span className="optional">{t.optional}</span></legend>
      <div className="ci-chips">{t.kinds.map(kind => <button type="button" key={kind} className="chip" aria-pressed={form.kind === kind} onClick={() => set("kind", form.kind === kind ? "" : kind)}>{kind}</button>)}</div>
    </fieldset>
    <div className="form-row"><label htmlFor="ct-msg">{t.msg} <span aria-hidden="true">*</span></label><textarea id="ct-msg" rows={5} maxLength={1500} value={form.message} onChange={e => set("message", e.target.value)} placeholder={t.msgPh} /></div>
    <div className="hp-field" aria-hidden="true"><label htmlFor="ct-website">{tr.reviews.trap}</label><input id="ct-website" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></div>
    <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} aria-required="true" /><span>{t.consent}<Link to={local("/privacidad")}>{tr.reviews.privacyLink}</Link>.</span></label>
    <div className="form-actions"><small className="form-note">{form.message.length}/1500</small><button type="submit" className="ci-btn is-yellow" disabled={sending}>{sending ? t.sending : t.send} {!sending && <ArrowRight />}</button></div>
  </form>;
}

export function Contact({ label }: { label: string }) {
  const t = useT().contact;
  const local = useLocalize();
  const [mode, setMode] = useState<"calendario" | "mensaje">("calendario");
  const [ref, nearby] = useNear<HTMLElement>("600px 0px");
  const [asked, setAsked] = useState(false);
  const near = nearby || asked;
  // Cualquier enlace a #reservar (cabecera, botones, sello, otras páginas) abre aquí el calendario
  useEffect(() => {
    const show = () => { setMode("calendario"); setAsked(true); };
    const openIfBooking = () => { if (window.location.hash === "#reservar") show(); };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href$='#reservar']");
      if (!link) return;
      show();
      // Bajar siempre hasta el calendario, aunque la dirección ya terminara en #reservar
      window.setTimeout(() => document.getElementById("reservar")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    };
    openIfBooking();
    window.addEventListener("hashchange", openIfBooking);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", openIfBooking); document.removeEventListener("click", onClick); };
  }, []);
  const tabs = [["calendario", CalendarDays, t.calendar], ["mensaje", Mail, t.message]] as const;
  return <section ref={ref} id="contacto" className="ci-section is-deep ci-contact"><div className="ci-wrap">
    <SectionHead label={label} />
    <Reveal><h2 className="ci-contact-title">{t.title}<em>.</em></h2></Reveal>
    <div id="reservar" className="ci-contact-booking">
    <div className="ci-tabs" role="tablist" aria-label={t.switchLabel}>
      {tabs.map(([id, Icon, text]) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={mode === id} aria-controls="contacto-panel" tabIndex={mode === id ? 0 : -1} onClick={() => setMode(id)}
        onKeyDown={e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const next = mode === "calendario" ? "mensaje" : "calendario"; setMode(next); document.getElementById(`tab-${next}`)?.focus(); } }}><Icon strokeWidth={1.3} /> {text}</button>)}
    </div>
    <div id="contacto-panel" className="ci-contact-panel" role="tabpanel" aria-labelledby={`tab-${mode}`}>
      {mode === "calendario"
        ? (near ? <Suspense fallback={<p className="status-text">{t.opening}</p>}><BookingChat /></Suspense> : <p className="status-text">{t.opening}</p>)
        : <ContactForm />}
    </div>
    </div>
    <p className="ci-contact-wa"><span>{t.whatsappLead}</span><a className="ci-btn is-line" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle /> {t.whatsappBtn} <ArrowUpRight /></a></p>
    <Reveal><div className="ci-contact-extra">
      <a className="ci-mail" href="mailto:hola@casaiglesias.es">hola@casaiglesias.es <ArrowUpRight strokeWidth={1.2} /></a>
      <div className="ci-contact-links">
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp <ArrowUpRight /></a>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><AtSign /> Instagram <ArrowUpRight /></a>
        <Link to={local("/cuestionario")}><FileText /> {t.brief} <ArrowUpRight /></Link>
      </div>
    </div></Reveal>
  </div></section>;
}
