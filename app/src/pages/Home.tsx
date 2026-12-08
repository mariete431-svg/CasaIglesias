import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Plus } from "lucide-react";
import { EditorialMarquee, Entrance, introPending, Reveal, Stamp, useMotionPreference } from "@/components/EditorialEffects";
import { Contact, CvMagnet, Faq, InstagramFeed, Newsletter, Process, SectionHead, sectionLabel } from "@/components/HomeSections";
import { BrandSeal, usePageTitle } from "@/components/SiteChrome";
import { asset, loadSupabase } from "@/lib/asset";
import { capitalize, dayKey } from "@/lib/appointments";
import { LOCALES, useLang, useLocalize, useT } from "@/i18n";
import { BRAND_PLANS, BRAND_PRICES, EXTRA_PRICES, PACK_PRICES, PROJECTS, WEB_PLANS, euros, type Kind, type PlanId } from "@/content/portada";
import { QuoteWizard, type QuotePlan } from "@/components/QuoteWizard";

// El calendario de reservas solo se descarga al abrir su desplegable
const BookingChat = lazy(() => import("@/components/BookingChat").then(m => ({ default: m.BookingChat })));

export const CV_PDF = asset("cv-mario-iglesias.pdf");

const SHOTS = PROJECTS.filter(p => p.shot);
const EASE = [.22, 1, .36, 1] as const;

/** Pone en cursiva amarilla la palabra «web» del titular (en hebreo no hay, y se queda tal cual). */
function Emphasize({ text }: { text: string }) {
  const parts = text.split(/(\S*web\S*)/i);
  return <>{parts.map((part, i) => i % 2 ? <em key={i}>{part}</em> : part)}</>;
}

/** Etiquetas de cada proyecto: «Webs · Marca». */
function useKindLabel() {
  const k = useT().kinds;
  const names: Record<Kind, string> = { web: k.web, reservas: k.bookings, marca: k.brand };
  return (kinds: Kind[]) => kinds.map(x => names[x]).join(" · ");
}

/* =========================================================
   Inicio: titular a la izquierda y, a la derecha, las webs
   reales de los proyectos en un ordenador y un móvil que van
   cambiando solos (se paran al pasar el ratón, al elegir una
   con los puntos o con «reducir movimiento»).
   ========================================================= */
function Hero({ ready }: { ready: boolean }) {
  const t = useT();
  const reduced = useMotionPreference();
  const kindLabel = useKindLabel();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduced || paused || !ready) return;
    const id = window.setInterval(() => setActive(i => (i + 1) % SHOTS.length), 3600);
    return () => window.clearInterval(id);
  }, [reduced, paused, ready]);
  const current = SHOTS[active]!;
  // Solo se descargan la captura que se ve y la siguiente (no las cuatro a la vez)
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    if (!ready) return;
    setLoaded(prev => prev.has(active) && prev.has((active + 1) % SHOTS.length) ? prev : new Set([...prev, active, (active + 1) % SHOTS.length]));
  }, [active, ready]);
  const show = ready ? { opacity: 1, y: 0 } : undefined;
  const enter = (delay: number) => ({ initial: { opacity: 0, y: 18 }, animate: show, transition: { delay, duration: .8, ease: EASE } });

  return <section className="ci-hero" aria-labelledby="hero-title"><div className="ci-wrap ci-hero-grid">
    <div className="ci-hero-text">
      <motion.p className="eyebrow ci-hero-eyebrow" {...enter(.1)}><span>{t.hero.eyebrow}</span> <span className="ci-pill"><i aria-hidden="true" />{t.hero.available}</span></motion.p>
      {/* El titular sale ya visible (sin animación): es lo primero que se pinta en el móvil */}
      <h1 id="hero-title"><Emphasize text={t.hero.seoTitle} /></h1>
      <p className="ci-lead"><strong>{t.hero.subtitle1}</strong> {t.hero.subtitle2}</p>
      <motion.div className="ci-actions" {...enter(.5)}>
        <a className="ci-btn is-yellow" href="#reservar" data-cursor={t.cursor.book}>{t.hero.book} <ArrowUpRight /></a>
        <a className="ci-btn is-line" href="#proyectos">{t.hero.projects} <ArrowUpRight /></a>
      </motion.div>
      <motion.p className="ci-signature" {...enter(.65)}><BrandSeal size={34} /><span>{t.hero.bottomLeft}</span></motion.p>
    </div>

    <motion.div className="ci-showcase" initial={{ opacity: 0, y: 30 }} animate={show} transition={{ delay: .3, duration: 1.1, ease: EASE }}
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      <div className="ci-device ci-laptop" aria-hidden="true"><span className="ci-device-bar"><i /><i /><i /></span>
        <div className="ci-screen">{SHOTS.map((p, i) => loaded.has(i) && <img key={p.key} className={i === active ? "is-on" : ""} src={asset(`proyectos/${p.shot}.webp`)}
          srcSet={`${asset(`proyectos/${p.shot}-640.webp`)} 640w, ${asset(`proyectos/${p.shot}.webp`)} 1200w`} sizes="(max-width: 1000px) 88vw, 46vw" alt="" width={1200} height={750}
          {...(i === 0 ? { fetchPriority: "high" as const } : {})} decoding="async" />)}</div>
      </div>
      <div className="ci-device ci-phone" aria-hidden="true">
        <div className="ci-screen">{SHOTS.map((p, i) => loaded.has(i) && <img key={p.key} className={i === active ? "is-on" : ""} src={asset(`proyectos/${p.shot}-movil.webp`)} alt="" width={360} height={720} decoding="async" />)}</div>
      </div>
      <div className="ci-showcase-caption">
        <a href="#proyectos"><strong>{current.name}</strong><span>{kindLabel(current.kinds)}</span></a>
        <div className="ci-dots" role="group" aria-label={t.projects.gallery}>{SHOTS.map((p, i) =>
          <button key={p.key} type="button" aria-label={p.name} aria-pressed={i === active} onClick={() => { setActive(i); setPaused(true); }} />)}</div>
      </div>
      <div className="ci-hero-stamp"><Stamp show={ready} /></div>
    </motion.div>
  </div>
    <div className="ci-hero-bottom"><div className="ci-wrap"><span>{t.hero.bottomLeft}</span><a href="#reservar">{t.chrome.scrollHint.toUpperCase()} ↓</a></div></div>
  </section>;
}

/* ---------- 01 · Reservar una reunión (desplegable con el calendario real) ---------- */
function StartHere({ label }: { label: string }) {
  const t = useT();
  const shortDay = new Intl.DateTimeFormat(LOCALES[useLang()], { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<string[] | null>(null);

  // Los próximos huecos se piden al acercarse a esta sección, para no retrasar la portada
  const sectionRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !("IntersectionObserver" in window)) { setNear(true); return; }
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting) { setNear(true); observer.disconnect(); } }, { rootMargin: "200px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let active = true;
    const load = () => {
      const now = new Date();
      const to = dayKey(new Date(now.getTime() + 45 * 86_400_000));
      loadSupabase()
        .then(({ bookingClient }) => bookingClient.rpc("get_available_days", { p_from: dayKey(now), p_to: to }))
        .then(({ data, error }) => { if (active) setDays(!error && Array.isArray(data) ? data.slice(0, 3) : []); })
        .catch(() => { if (active) setDays([]); });
    };
    // Safari antiguo no tiene requestIdleCallback: allí se espera un momento fijo
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = hasIdle ? window.requestIdleCallback(load, { timeout: 3000 }) : window.setTimeout(load, 1500);
    return () => {
      active = false;
      if (hasIdle) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
    };
  }, [near]);

  // Cualquier enlace a #reservar (cabecera, botones, sello, otras páginas) abre el calendario
  useEffect(() => {
    const openIfBooking = () => { if (window.location.hash === "#reservar") setOpen(true); };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href$='#reservar']");
      if (!link) return;
      setOpen(true);
      // Bajar siempre hasta el calendario, aunque la dirección ya terminara en #reservar
      window.setTimeout(() => document.getElementById("reservar")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    };
    openIfBooking();
    window.addEventListener("hashchange", openIfBooking);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", openIfBooking); document.removeEventListener("click", onClick); };
  }, []);

  const nextDays = days === null ? t.start.checking
    : days.length ? `${t.start.next}: ${days.map(d => capitalize(shortDay.format(new Date(`${d}T12:00:00Z`)).replace(".", ""))).join(" · ")}`
      : t.start.seeCalendar;

  return <section ref={sectionRef} id="servicios" className="ci-section ci-start-section"><div className="ci-wrap">
    <SectionHead label={label} />
    <h2 className="sr-only">{t.start.srTitle}</h2>
    <Reveal><div id="reservar" className={`ci-start ${open ? "is-open" : ""}`}>
      <button type="button" className="ci-start-toggle" aria-expanded={open} aria-controls="start-reservar" onClick={() => setOpen(v => !v)} data-cursor={open ? t.cursor.close : t.cursor.open}>
        <span className="ci-start-icon" aria-hidden="true"><CalendarDays strokeWidth={1.2} /></span>
        <span className="ci-start-text"><strong>{t.start.title1} <em>{t.start.titleEm}</em></strong><small>{t.start.meta} · {nextDays}</small></span>
        <span className="ci-start-plus" aria-hidden="true"><Plus /></span>
      </button>
      <motion.div id="start-reservar" className="ci-start-panel" inert={!open} initial={false} animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }} transition={{ duration: .55, ease: EASE }}>
        {open && <div className="ci-start-inner"><Suspense fallback={<p className="status-text">{t.start.opening}</p>}><BookingChat /></Suspense></div>}
      </motion.div>
    </div></Reveal>
  </div></section>;
}

/* ---------- 02 · Proyectos: tarjetas con capturas reales que se pasan de lado ---------- */
const KIND_FILTERS = [["todo", "all"], ["web", "web"], ["reservas", "bookings"], ["marca", "brand"]] as const;

function KindFilter({ value, onChange, label }: { value: string; onChange: (v: "todo" | Kind) => void; label: string }) {
  const t = useT().kinds;
  return <div className="ci-chips" role="group" aria-label={label}>
    {KIND_FILTERS.map(([id, key]) => <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => onChange(id)}>{t[key]}</button>)}
  </div>;
}

function Projects({ label }: { label: string }) {
  const t = useT().projects;
  const local = useLocalize();
  const kindLabel = useKindLabel();
  const [kind, setKind] = useState<"todo" | Kind>("todo");
  const track = useRef<HTMLDivElement>(null);
  const visible = PROJECTS.filter(p => kind === "todo" || p.kinds.includes(kind));
  const move = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>(".ci-card");
    if (!el || !card) return;
    const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({ left: dir * rtl * (card.offsetWidth + 22), behavior: "smooth" });
  };
  const change = (k: "todo" | Kind) => { setKind(k); track.current?.scrollTo({ left: 0, behavior: "smooth" }); };

  return <section id="proyectos" className="ci-section is-deep">
    <div className="ci-wrap">
      <SectionHead label={label} />
      <Reveal><div className="ci-intro"><h2>{t.title1}<br /><em>{t.titleEm}</em></h2><p>{t.intro}</p></div></Reveal>
      <div className="ci-controls"><KindFilter value={kind} onChange={change} label={t.filter} />
        <div className="ci-arrows"><button type="button" onClick={() => move(-1)} aria-label={t.prev}><ArrowLeft /></button><button type="button" onClick={() => move(1)} aria-label={t.next}><ArrowRight /></button></div></div>
    </div>
    <div ref={track} className="ci-gallery" role="list" aria-label={t.gallery}>
      <AnimatePresence initial={false} mode="popLayout">{visible.map(project => {
        const description = t.items[project.key];
        const external = project.to.startsWith("http");
        const linkProps = external ? { href: project.to, target: "_blank", rel: "noopener noreferrer" } : { href: project.to };
        return <motion.div key={project.key} role="listitem" className={`ci-card ${project.shot ? "" : "is-own"}`} layout
          initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .97 }} transition={{ duration: .4, ease: EASE }}>
          {project.shot ? <>
            <header><h3>{project.name}</h3><span>{kindLabel(project.kinds)}</span></header>
            <a className="ci-stage" {...linkProps} tabIndex={-1} aria-hidden="true">
              <span className="ci-device ci-laptop"><span className="ci-device-bar"><i /><i /><i /></span><img src={asset(`proyectos/${project.shot}.webp`)} srcSet={`${asset(`proyectos/${project.shot}-640.webp`)} 640w, ${asset(`proyectos/${project.shot}.webp`)} 1200w`} sizes="(max-width: 1000px) 90vw, 560px" alt="" width={1200} height={750} loading="lazy" decoding="async" /></span>
              <span className="ci-device ci-phone"><img src={asset(`proyectos/${project.shot}-movil.webp`)} alt="" width={360} height={720} loading="lazy" decoding="async" /></span>
            </a>
            <footer><p>{description}</p><a {...linkProps} aria-label={`${project.name}: ${t.visit}${external ? ` (${t.newTab})` : ""}`}>{t.visit} <ArrowUpRight /></a></footer>
          </> : <a className="ci-own" href={project.to.startsWith("#") ? project.to : local(project.to)}>
            <BrandSeal size={84} /><h3>Casa <em>Iglesias</em></h3><p>{description}</p>
          </a>}
        </motion.div>;
      })}</AnimatePresence>
    </div>
  </section>;
}

/* ---------- 03 · Servicios y precios (cada plan abre el presupuesto por WhatsApp) ---------- */
type Pack = { id: PlanId; name: string; price: number; time: string; tag?: string; items: string[] };

function PriceCard({ pack, featured, onQuote }: { pack: Pack; featured?: boolean; onQuote: (plan: QuotePlan) => void }) {
  const t = useT();
  return <Reveal><article className={`ci-plan ${featured ? "is-featured" : ""}`}>
    {pack.tag && <span className="ci-plan-tag">{pack.tag}</span>}
    <span className="eyebrow">{pack.name}</span>
    <p className="ci-plan-price">{euros(pack.price)}<small>{t.pricing.tax}</small></p>
    <p className="ci-plan-time">{t.pricing.delivery} {pack.time}</p>
    <ul>{pack.items.map(item => <li key={item}>{item}</li>)}</ul>
    <button type="button" className={`ci-btn ${featured ? "is-dark" : pack.tag ? "is-yellow" : "is-line"}`} data-cursor={t.cursor.open}
      onClick={() => onQuote({ id: pack.id, name: pack.name, price: pack.price })}>{t.pricing.quote} <ArrowUpRight /></button>
  </article></Reveal>;
}

function Pricing({ label }: { label: string }) {
  const t = useT().pricing;
  const packages: Pack[] = PACK_PRICES.map((p, i) => ({ ...p, id: WEB_PLANS[i]!, ...t.packages[i]! }));
  const brandPackages: Pack[] = BRAND_PRICES.map((price, i) => ({ price, id: BRAND_PLANS[i]!, ...t.brandPackages[i]! }));
  const [quote, setQuote] = useState<QuotePlan | null>(null);
  return <section id="precios" className="ci-section"><div className="ci-wrap">
    <SectionHead label={label} />
    <Reveal><div className="ci-intro"><h2>{t.title1}<br /><em>{t.titleEm}</em></h2><p>{t.intro}</p></div></Reveal>
    <div className="ci-plans">{packages.map(pack => <PriceCard key={pack.id} pack={pack} featured={pack.id === "reservas"} onQuote={setQuote} />)}</div>
    <Reveal><div className="ci-subhead"><h3>{t.brandTitle} <em>{t.brandTitleEm}</em></h3><p>{t.brandIntro}</p></div></Reveal>
    <div className="ci-plans">{brandPackages.map(pack => <PriceCard key={pack.id} pack={pack} onQuote={setQuote} />)}</div>
    <Reveal><div className="ci-more">
      <div><span className="eyebrow">{t.maintenanceLabel}</span><p><strong>{t.maintenancePrice}</strong> {t.maintenance}</p></div>
      <div><span className="eyebrow">{t.extrasLabel}</span><p>{t.extras.map((name, i) => <span key={name}>{name} · <strong>{euros(EXTRA_PRICES[i]!)}</strong></span>)}</p></div>
      <div><span className="eyebrow">{t.launchLabel}</span><p><strong>{t.launchStrong}</strong>{t.launch}</p></div>
    </div></Reveal>
    <AnimatePresence>{quote && <QuoteWizard key={quote.id} plan={quote} onClose={() => setQuote(null)} />}</AnimatePresence>
  </div></section>;
}

/* ---------- 05 · El estudio ---------- */
function Studio({ label }: { label: string }) {
  const t = useT().studio;
  return <section id="estudio" className="ci-section"><div className="ci-wrap">
    <SectionHead label={label} />
    <div className="ci-studio">
      <Reveal><figure className="ci-portrait"><img src={asset("foto.jpg")} alt={t.portraitAlt} width={480} height={640} loading="lazy" decoding="async" /><figcaption>Mario Iglesias</figcaption></figure></Reveal>
      <Reveal delay={.08}><div>
        <h2>{t.title1}<br /><em>{t.titleEm}</em></h2>
        <blockquote>{t.quote}</blockquote>
        <p>{t.p1}</p><p>{t.p2}</p>
        <dl className="ci-facts">{t.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div></Reveal>
    </div>
  </div></section>;
}

export default function Home() {
  const t = useT();
  usePageTitle(t.meta.home);
  // Mientras está la foto de entrada, el inicio espera para aparecer cuando la foto se va
  const [heroReady, setHeroReady] = useState(() => !introPending());
  return <>
    <Entrance onReveal={() => setHeroReady(true)} />
    <main id="inicio" className="ci-home">
      <Hero ready={heroReady} />
      <StartHere label={sectionLabel(t.start.label, 1)} />
      <Projects label={sectionLabel(t.projects.label, 2)} />
      <Pricing label={sectionLabel(t.pricing.label, 3)} />
      <Process label={sectionLabel(t.process.label, 4)} />
      <EditorialMarquee />
      <Studio label={sectionLabel(t.studio.label, 5)} />
      <CvMagnet />
      <Faq label={sectionLabel(t.faq.label, 6)} />
      <InstagramFeed />
      <Newsletter />
      <Contact label={sectionLabel(t.contact.label, 7)} />
    </main>
  </>;
}
