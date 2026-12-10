import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarCheck, MapPin, MessageCircle, Monitor, Palette, QrCode, Star, type LucideIcon } from "lucide-react";
import { EditorialMarquee, Entrance, introPending, Reveal, Stamp, useMotionPreference } from "@/components/EditorialEffects";
import { Contact, CvMagnet, Faq, InstagramFeed, Newsletter, Process, SectionHead, sectionLabel, WHATSAPP_URL } from "@/components/HomeSections";
import { BrandSeal, usePageTitle } from "@/components/SiteChrome";
import { asset } from "@/lib/asset";
import { useLocalize, useT } from "@/i18n";
import { BRAND_PLANS, BRAND_PRICES, EXTRA_PRICES, PACK_PRICES, PROJECTS, QR_FROM, SERVICES, WEB_PLANS, euros, type Kind, type PlanId, type ServiceKey } from "@/content/portada";
import { QuoteWizard, type QuotePlan } from "@/components/QuoteWizard";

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
// Etiquetas de servicios del inicio (mismo orden que «chips» en cada idioma)
const HERO_CHIPS: [ServiceKey, LucideIcon][] = [["web", Monitor], ["reservas", CalendarCheck], ["carta", QrCode], ["google", MapPin], ["resenas", Star], ["marca", Palette]];
const LOWEST_PRICE = Math.min(...SERVICES.filter(s => !s.monthly).map(s => s.price)); // sin contar la cuota mensual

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
        <a className="ci-btn ci-btn-wa" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" /> {t.hero.whatsappBtn}</a>
      </motion.div>
      {/* Lo que hago, de un vistazo: cada etiqueta baja a su fila en «Lo que hago» */}
      <motion.ul className="ci-hero-chips" aria-label={t.hero.chipsLabel} {...enter(.56)}>{HERO_CHIPS.map(([key, Icon], i) =>
        <li key={key}><a href={`#svc-${key}`}><Icon aria-hidden="true" />{t.hero.chips[i]}</a></li>)}</motion.ul>
      <motion.p className="ci-hero-meta" {...enter(.6)}><i aria-hidden="true" />{t.hero.madeIn} · {t.hero.pricesFrom} {euros(LOWEST_PRICE)} · <a href="#proyectos">{t.hero.projects} <ArrowRight /></a></motion.p>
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
        <a href="#proyectos"><strong>{current.name}</strong><span>{kindLabel(current.kinds)}</span><em className="ci-sample-tag">{current.sample ? t.hero.sample : t.hero.real}</em></a>
        <div className="ci-dots" role="group" aria-label={t.projects.gallery}>{SHOTS.map((p, i) =>
          <button key={p.key} type="button" aria-label={p.name} aria-pressed={i === active} onClick={() => { setActive(i); setPaused(true); }} />)}</div>
      </div>
      <div className="ci-hero-stamp"><Stamp show={ready} /></div>
    </motion.div>
  </div>
    <div className="ci-hero-bottom"><div className="ci-wrap"><span aria-hidden="true" /><a href="#ventajas">{t.chrome.scrollHint.toUpperCase()} ↓</a></div></div>
  </section>;
}

/* ---------- 01 · Lo que hago: todos los servicios en una lista clara, con precio y un botón real ---------- */
function Services({ label }: { label: string }) {
  const t = useT();
  const sv = t.services;
  const wa = (name: string) => `${WHATSAPP_URL}?text=${encodeURIComponent(sv.msg + name)}`;
  return <section id="servicios" className="ci-section ci-services" aria-labelledby="services-title"><div className="ci-wrap">
    <SectionHead label={label} />
    <Reveal><div className="ci-intro"><h2 id="services-title">{sv.title1}<br /><em>{sv.titleEm}</em></h2><p>{sv.intro}</p></div></Reveal>
    <ul className="ci-svc">{SERVICES.map(item => {
      const [name, text] = sv.items[item.key]!;
      const external = item.to === "wa";
      return <li key={item.key} id={`svc-${item.key}`}>
        <strong>{name}</strong>
        <p>{text}</p>
        <span className="ci-svc-price">{sv.from} <b>{euros(item.price)}</b>{item.monthly ? sv.perMonth : ""}</span>
        <a href={external ? wa(name) : item.to} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} aria-label={`${external ? sv.ask : sv.see}: ${name}`}>
          {external ? sv.ask : sv.see} {external ? <ArrowUpRight /> : <ArrowRight />}</a>
      </li>;
    })}</ul>
    <Reveal><p className="ci-svc-help"><span>{sv.help}</span> <a className="ci-btn is-yellow" href={wa(sv.help)} target="_blank" rel="noopener noreferrer">{sv.helpCta} <ArrowUpRight /></a></p></Reveal>
  </div></section>;
}

/* ---------- 01 · Sin sorpresas: lo que el cliente sabe antes de empezar (todo sale de los precios y las preguntas) ---------- */
function NoSurprises({ label }: { label: string }) {
  const t = useT();
  return <section id="ventajas" className="ci-section ci-promise-section"><div className="ci-wrap">
    <SectionHead label={label} />
    <Reveal><div className="ci-intro"><h2>{t.promise.title1}<br /><em>{t.promise.titleEm}</em></h2></div></Reveal>
    <ul className="ci-promise">{t.promise.items.map(([title, text], i) => <li key={title}><Reveal delay={i * .05}><strong>{title}</strong><p>{text}</p></Reveal></li>)}</ul>
    <Reveal><p className="ci-promise-cta"><a className="ci-btn is-yellow" href="#reservar" data-cursor={t.cursor.book}>{t.hero.book} <ArrowUpRight /></a><span>{t.start.meta}</span></p></Reveal>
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
  const sampleLabel = useT().hero.sample;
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
            <header><h3>{project.name}</h3><span>{kindLabel(project.kinds)}{project.sample && <em className="ci-sample-tag">{sampleLabel}</em>}</span></header>
            <a className="ci-stage" {...linkProps} tabIndex={-1} aria-hidden="true">
              <span className="ci-device ci-laptop"><span className="ci-device-bar"><i /><i /><i /></span><img src={asset(`proyectos/${project.shot}.webp`)} srcSet={`${asset(`proyectos/${project.shot}-640.webp`)} 640w, ${asset(`proyectos/${project.shot}.webp`)} 1200w`} sizes="(max-width: 1000px) 90vw, 760px" alt="" width={1200} height={750} loading="lazy" decoding="async" /></span>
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
type Pack = { id: PlanId; name: string; for?: string; price: number; time: string; tag?: string; items: string[] };

function PriceCard({ pack, featured, onQuote }: { pack: Pack; featured?: boolean; onQuote: (plan: QuotePlan) => void }) {
  const t = useT();
  return <Reveal><article className={`ci-plan ${featured ? "is-featured" : ""}`}>
    {pack.tag && <span className="ci-plan-tag">{pack.tag}</span>}
    <span className="eyebrow">{pack.name}</span>
    {pack.for && <p className="ci-plan-for">{pack.for}</p>}
    <p className="ci-plan-price">{euros(pack.price)}<small>{t.pricing.tax}</small></p>
    <p className="ci-plan-time">{t.pricing.delivery} {pack.time}</p>
    <ul>{pack.items.map(item => <li key={item}>{item}</li>)}</ul>
    <button type="button" className={`ci-btn ${featured ? "is-dark" : pack.tag ? "is-yellow" : "is-line"}`} data-cursor={t.cursor.open}
      onClick={() => onQuote({ id: pack.id, name: pack.name, price: pack.price })}>{t.pricing.choose(pack.name)} <ArrowUpRight /></button>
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
    <Reveal><p className="ci-launch"><span className="eyebrow">{t.launchLabel}</span><span><strong>{t.launchStrong}</strong>{t.launch}</span></p></Reveal>
    <div className="ci-plans is-four">{packages.map(pack => <PriceCard key={pack.id} pack={pack} featured={pack.id === "reservas"} onQuote={setQuote} />)}</div>
    <Reveal><div className="ci-subhead"><h3>{t.brandTitle} <em>{t.brandTitleEm}</em></h3><p>{t.brandIntro}</p></div></Reveal>
    <div className="ci-plans">{brandPackages.map(pack => <PriceCard key={pack.id} pack={pack} onQuote={setQuote} />)}</div>
    <Reveal><div className="ci-more">
      <div><span className="eyebrow">{t.maintenanceLabel}</span><p><strong>{t.maintenancePrice}</strong> {t.maintenance}</p></div>
      <div><span className="eyebrow">{t.extrasLabel}</span><p>{t.extras.slice(0, QR_FROM).map((name, i) => <span key={name}>{name} · <strong>{euros(EXTRA_PRICES[i]!)}</strong></span>)}</p></div>
      <div className="ci-qr"><span className="eyebrow">{t.qrLabel}</span>
        <p>{t.extras.slice(QR_FROM).map((name, i) => <span key={name}>{name} · <strong>{euros(EXTRA_PRICES[QR_FROM + i]!)}</strong></span>)}</p>
        <p className="ci-qr-text">{t.qrText}</p>
        <a href={`${WHATSAPP_URL}?text=${encodeURIComponent(t.qrMsg)}`} target="_blank" rel="noopener noreferrer">{t.qrAsk} <ArrowRight /></a>
      </div>
    </div></Reveal>
    <AnimatePresence>{quote && <QuoteWizard key={quote.id} plan={quote} onClose={() => setQuote(null)} />}</AnimatePresence>
  </div></section>;
}

/* ---------- Precio en directo: banda burdeos con el precio enorme que cambia al tocar lo que necesitas.
   Las tres primeras opciones suben de plan (Esencial, Negocio, Reservas); las otras suman extras.
   El botón abre WhatsApp con el resumen ya escrito: no se guarda nada en la web. ---------- */
const BAND_EXTRAS = [1, 3, 4]; // posiciones en EXTRA_PRICES: versión en inglés, carta QR, kit de reseñas
function PriceBand() {
  const t = useT();
  const b = t.band;
  const [picked, setPicked] = useState<Set<number>>(() => new Set());
  const toggle = (i: number) => setPicked(prev => { const next = new Set(prev); next.has(i) ? next.delete(i) : next.add(i); return next; });
  const tier = [2, 1, 0].find(i => picked.has(i)); // el plan más alto elegido
  const planIndex = tier === undefined ? 0 : tier + 1;
  const plan = t.pricing.packages[planIndex]!.name;
  const extras = BAND_EXTRAS.map((e, k) => ({ on: picked.has(3 + k), label: b.options[3 + k]!, price: EXTRA_PRICES[e]! })).filter(x => x.on);
  const total = PACK_PRICES[planIndex]!.price + extras.reduce((sum, x) => sum + x.price, 0);
  const totalText = `${euros(total)} ${t.pricing.tax}`;
  const href = `${WHATSAPP_URL}?text=${encodeURIComponent(b.msg(plan, extras.map(x => x.label).join(", "), totalText))}`;
  return <section className="ci-band" aria-labelledby="band-title"><div className="ci-wrap">
    <p className="eyebrow" id="band-title">{b.eyebrow} · <strong>{plan}</strong></p>
    <p className="ci-band-price" aria-live="polite">{euros(total)}<small>{t.pricing.tax}</small></p>
    <p className="ci-band-hint">{b.hint}</p>
    <div className="ci-band-options" role="group" aria-label={b.hint}>{b.options.map((label, i) =>
      <button key={label} type="button" aria-pressed={picked.has(i)} onClick={() => toggle(i)}>{label}</button>)}</div>
    <a className="ci-btn is-yellow" href={href} target="_blank" rel="noopener noreferrer">{b.ask} <ArrowUpRight /></a>
  </div></section>;
}

/* ---------- Escanéalo: QR real que abre la carta de ejemplo (public/carta-ejemplo). En el móvil, además, un botón ---------- */
function ScanDemo() {
  const t = useT().scan;
  return <section id="carta-qr" className="ci-section ci-scan" aria-labelledby="scan-title"><div className="ci-wrap ci-scan-grid">
    <Reveal><div>
      <span className="eyebrow">{t.eyebrow}</span>
      <h2 id="scan-title">{t.title1}<br /><em>{t.titleEm}</em></h2>
      <p className="ci-muted">{t.text}</p>
      <p className="ci-scan-actions"><a className="ci-btn is-line" href={asset("carta-ejemplo/")} target="_blank" rel="noopener">{t.open} <ArrowUpRight /></a><span>{t.price}</span></p>
    </div></Reveal>
    <Reveal delay={.08}><figure className="ci-scan-qr"><img src={asset("qr-carta-ejemplo.svg")} alt={t.alt} width={320} height={320} loading="lazy" decoding="async" /></figure></Reveal>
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
      <Services label={sectionLabel(t.services.label, 1)} />
      <NoSurprises label={sectionLabel(t.promise.label, 2)} />
      <Projects label={sectionLabel(t.projects.label, 3)} />
      <PriceBand />
      <Pricing label={sectionLabel(t.pricing.label, 4)} />
      <ScanDemo />
      <Process label={sectionLabel(t.process.label, 5)} />
      <EditorialMarquee />
      <Studio label={sectionLabel(t.studio.label, 6)} />
      <Faq label={sectionLabel(t.faq.label, 7)} />
      <Contact label={sectionLabel(t.contact.label, 8)} />
      <InstagramFeed />
      <Newsletter />
      <CvMagnet />
    </main>
  </>;
}
