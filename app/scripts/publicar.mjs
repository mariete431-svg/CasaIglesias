// Copia la web construida (dist/) a la raíz del repositorio, que es lo que publica GitHub Pages.
// Cada página tiene su carpeta con una copia de index.html (con su propio título y descripción)
// para que su dirección funcione directamente y Google la entienda.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { es } from "../src/i18n/es.ts";
import { en } from "../src/i18n/en.ts";
import { it } from "../src/i18n/it.ts";
import { de } from "../src/i18n/de.ts";
import { fr } from "../src/i18n/fr.ts";
import { he } from "../src/i18n/he.ts";
import { PF } from "../src/content/portfolio.ts";
import { BRAND_PRICES, EXTRA_PRICES, MAINTENANCE_PRICE, PACK_PRICES, PROJECTS, euros } from "../src/content/portada.ts";
// Datos de contacto y base de datos: un solo sitio (src/config.ts)
import { EMAIL, INSTAGRAM_URL, SITE_URL, SUPABASE_URL, WHATSAPP } from "../src/config.ts";
// Final de cada artículo (servicio relacionado + lecturas relacionadas): el mismo que enseña la web
import { CIERRE_BOTONES, cierreBlog, relacionados } from "../src/content/cierreBlog.ts";
import { execFileSync } from "node:child_process";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(app, "dist");
const root = join(app, "..");
const BASE = "/";
const SITE = SITE_URL;

// index: si Google debe mostrar la página en sus resultados
const pages = {
  "": {
    title: "Casa Iglesias — Diseño y desarrollo web en Tenerife",
    description: "Páginas web rápidas y a medida para negocios de Tenerife y Canarias. Bares, peluquerías, talleres y tiendas: lista en una semana, desde 99 €.",
    index: true,
  },
  cv: {
    title: "CV — Casa Iglesias",
    description: "Currículum de Mario Iglesias Martínez: experiencia en atención al cliente, cocina y restauración, formación y habilidades. Descárgalo en PDF.",
    index: false,
  },
  "crear-cv": {
    title: "Crea tu currículum gratis — Casa Iglesias",
    description: "Herramienta gratuita para crear tu CV en directo y guardarlo en PDF. Sin registrarte y sin enviar tus datos a ningún sitio.",
    index: true,
  },
  "crear-portfolio": { title: PF.title, description: PF.description, index: true },
  privacidad: {
    title: "Privacidad y aviso legal — Casa Iglesias",
    description: "Qué datos guarda la web de Mario Iglesias, para qué se usan y cómo pedir que se borren.",
    index: true,
  },
  blog: {
    title: "Blog — Casa Iglesias",
    description: "Consejos prácticos de Casa Iglesias para que tu negocio se vea bien en internet y consiga más clientes: webs, reservas online, Google y marca.",
    index: true,
  },
  cuestionario: {
    title: "Cuestionario para empezar tu web — Casa Iglesias",
    description: "Cuéntame tu negocio en diez minutos: qué haces, a quién te diriges y qué necesitas. Con tus respuestas preparo una propuesta a tu medida.",
    index: false,
  },
  baja: { title: "Darse de baja del boletín — Casa Iglesias", description: "Darse de baja del boletín de Casa Iglesias.", index: false },
  admin: { title: "Panel privado — Casa Iglesias", description: "Acceso privado.", index: false },
};

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Seguridad: la página solo puede cargar cosas de la propia web y de la base de datos (Supabase).
// Va solo en la versión publicada: en desarrollo, Vite necesita scripts propios.
const SUPABASE = SUPABASE_URL;
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // Fotos de opiniones (Supabase) y del Instagram (Behold)
  `img-src 'self' data: blob: ${SUPABASE} https://behold.pictures https://*.behold.pictures https://*.cdninstagram.com https://*.fbcdn.net`,
  "font-src 'self'",
  `connect-src 'self' ${SUPABASE} ${SUPABASE.replace("https://", "wss://")} https://feeds.behold.so`,
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");
const securityMeta = `
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />`;

// Ficha para Google: quién es Mario (datos estructurados de schema.org)
const personJson = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE}#mario`,
      name: "Mario Iglesias Martínez",
      alternateName: "Mario Iglesias",
      jobTitle: "Diseño y desarrollo web",
      worksFor: { "@id": `${SITE}#estudio` },
      url: SITE,
      image: `${SITE}og-imagen.jpg`,
      email: `mailto:${EMAIL}`,
      address: { "@type": "PostalAddress", addressLocality: "Santa Cruz de Tenerife", addressRegion: "Santa Cruz de Tenerife", addressCountry: "ES" },
      knowsLanguage: ["es", "en"],
      sameAs: [INSTAGRAM_URL],
    },
    { "@type": "WebSite", "@id": `${SITE}#web`, url: SITE, name: "Casa Iglesias", alternateName: "Casa Iglesias · Estudio de diseño y desarrollo web", inLanguage: "es", publisher: { "@id": `${SITE}#estudio` } },
    { "@type": "ProfessionalService", "@id": `${SITE}#estudio`, name: "Casa Iglesias", description: "Estudio de diseño y desarrollo web", url: SITE, logo: `${SITE}apple-touch-icon.png`, image: `${SITE}og-imagen.jpg`, founder: { "@id": `${SITE}#mario` }, sameAs: [INSTAGRAM_URL], areaServed: "Tenerife", address: { "@type": "PostalAddress", streetAddress: "C/ Zurbarán, 22", postalCode: "38007", addressLocality: "Santa Cruz de Tenerife", addressRegion: "Santa Cruz de Tenerife", addressCountry: "ES" } },
  ],
});

// La misma ficha en cada idioma (el idioma y la descripción cambian)
const studioJson = (lang, description) => {
  const g = JSON.parse(personJson);
  const url = lang === "es" ? SITE : `${SITE}${lang}/`;
  for (const node of g["@graph"]) {
    if (node["@type"] === "WebSite") Object.assign(node, { inLanguage: lang, url, description });
    if (node["@type"] === "ProfessionalService") Object.assign(node, {
      description, email: EMAIL, telephone: `+${WHATSAPP}`, priceRange: "€€", areaServed: [{ "@type": "Place", name: "Tenerife" }, { "@type": "Place", name: "Islas Canarias" }, { "@type": "Country", name: "España" }],
      availableLanguage: ["es", "en", "it", "de", "fr", "he"],
      knowsAbout: ["Diseño web", "Desarrollo web", "Reservas online", "Identidad visual", "SEO local"],
      hasOfferCatalog: offerCatalog(lang, url),
    });
  }
  const t = DICTS[lang];
  g["@graph"].push(
    { "@type": "WebPage", "@id": `${url}#pagina`, url, name: t.hero.seoTitle, description, inLanguage: lang, isPartOf: { "@id": `${SITE}#web` }, about: { "@id": `${SITE}#estudio` }, primaryImageOfPage: `${SITE}og-imagen.jpg` },
    // Las mismas preguntas que se ven en la portada (sección «Preguntas frecuentes»)
    { "@type": "FAQPage", "@id": `${url}#preguntas`, inLanguage: lang, isPartOf: { "@id": `${url}#pagina` },
      mainEntity: t.faq.items.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  );
  return JSON.stringify(g);
};
// Los planes y precios tal y como salen en la web (sin IGIC), para que Google y las IA los lean bien
const offerCatalog = (lang, url) => {
  const p = DICTS[lang].pricing;
  const offer = (pack, price) => ({
    "@type": "Offer", name: pack.name, price: String(price), priceCurrency: "EUR", url: `${url}#precios`,
    priceSpecification: { "@type": "PriceSpecification", price: String(price), priceCurrency: "EUR", valueAddedTaxIncluded: false },
    itemOffered: { "@type": "Service", name: pack.name, description: [pack.for, ...pack.items].filter(Boolean).join(". "), provider: { "@id": `${SITE}#estudio` }, areaServed: "Tenerife" },
  });
  return {
    "@type": "OfferCatalog", name: `${p.title1} ${p.titleEm}`.replace(/\.$/, ""),
    itemListElement: [
      ...p.packages.map((pack, i) => offer(pack, PACK_PRICES[i].price)),
      ...p.brandPackages.map((pack, i) => offer(pack, BRAND_PRICES[i])),
      { "@type": "Offer", name: p.maintenanceLabel.charAt(0) + p.maintenanceLabel.slice(1).toLowerCase(), price: String(MAINTENANCE_PRICE), priceCurrency: "EUR", url: `${url}#precios`,
        priceSpecification: { "@type": "UnitPriceSpecification", price: String(MAINTENANCE_PRICE), priceCurrency: "EUR", valueAddedTaxIncluded: false, unitCode: "MON", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" } },
        itemOffered: { "@type": "Service", name: p.maintenanceLabel, description: p.maintenance, provider: { "@id": `${SITE}#estudio` } } },
    ],
  };
};
// El creador de CV es una herramienta gratuita: Google puede mostrarla como aplicación web
const cvToolJson = (lang, title, description) => JSON.stringify({
  "@context": "https://schema.org", "@type": "WebApplication", name: title.split(" — ")[0], description,
  url: `${SITE}${lang === "es" ? "" : `${lang}/`}crear-cv/`, inLanguage: lang, applicationCategory: "BusinessApplication", operatingSystem: "Web",
  isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, creator: { "@id": `${SITE}#estudio` },
});

// Texto real dentro del HTML para buscadores y para quien no tenga JavaScript.
// React lo sustituye por la página completa en cuanto carga.
const links = [["", "Inicio"], ["#precios", "Precios"], ["blog/", "Blog"], ["#reservar", "Reservar una reunión"], ["privacidad/", "Privacidad"]];
const fallback = (title, description, lang = "es") => `<div class="seo-fallback">
      <p>SANTA CRUZ DE TENERIFE</p>
      <h1>${escape(title.startsWith("Casa Iglesias —") ? title : title.split(" — ")[0])}</h1>
      <p>${escape(description)}</p>
      <nav aria-label="Páginas">${links.map(([href, label], i) => {
        const translated = lang !== "es" ? LANG_PAGES[lang].nav[i] : label;
        const prefix = lang !== "es" && !href.startsWith("blog") ? `${lang}/` : "";
        return `<a href="${BASE}${prefix}${href}">${escape(translated)}</a>`;
      }).join(" · ")}</nav>
      <p><a href="mailto:${EMAIL}">${EMAIL}</a></p>
    </div>`;

// ---------- Texto completo de cada página dentro del HTML ----------
// Bing, ChatGPT, Perplexity y otros buscadores casi no ejecutan JavaScript: si el HTML viene vacío,
// para ellos la web está vacía. Por eso la portada, el creador de CV y la privacidad llevan aquí
// todo su texto (sacado de los mismos diccionarios que usa la web). React lo cambia por la página
// animada en cuanto carga, así que quien navega normal no nota nada.
const DICTS = { es, en, it, de, fr, he };
const emailLink = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
const list = (items) => `<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
const heading = (tag, t) => `<${tag}>${escape(t.title1)} <em>${escape(t.titleEm)}</em></${tag}>`;
const priceBlock = (packs, prices, t) => packs.map((pack, i) => `
      <h4>${escape(pack.name)} · ${euros(prices[i])} ${escape(t.tax)}${pack.tag ? ` · ${escape(pack.tag)}` : ""}</h4>
      ${pack.for ? `<p>${escape(pack.for)}</p>
      ` : ""}<p>${escape(t.delivery)} ${escape(pack.time)}</p>${list(pack.items.map(escape))}`).join("");

function homeContent(lang) {
  const t = DICTS[lang];
  const pre = lang === "es" ? "" : `${lang}/`;
  const p = t.pricing;
  // La captura del inicio va ya en el HTML: así se ve en cuanto llega la página, sin esperar a la parte animada
  // (es lo más grande de la pantalla, y Google mide la velocidad por ella)
  return `<div class="seo-fallback is-full" id="inicio">
      <div class="fallback-hero">
        <div class="fallback-hero-text">
          <p>${escape(t.hero.eyebrow)}</p>
          <h1>${escape(t.hero.seoTitle).replace(/(\S*web\S*)/i, "<em>$1</em>")}</h1>
          <p>${escape(t.hero.subtitle1)} ${escape(t.hero.subtitle2)}</p>
          <p class="fallback-actions"><a href="#contacto">${escape(t.hero.book)}</a> <a href="#proyectos">${escape(t.hero.projects)}</a></p>
          <p><a href="https://wa.me/${WHATSAPP}">${escape(t.hero.whatsapp)}</a></p>
        </div>
        <div class="fallback-hero-shot" aria-hidden="true">
          <img src="${BASE}proyectos/brizna.webp" alt="" width="1200" height="750" fetchpriority="high" decoding="async" />
        </div>
      </div>
      <section id="ventajas">
        <p>${escape(t.promise.label)}</p><h2>${escape(t.promise.title1)} <em>${escape(t.promise.titleEm)}</em></h2>${list(t.promise.items.map(([k, v]) => `<strong>${escape(k)}</strong>: ${escape(v)}`))}
      </section>
      <section id="proyectos">
        <p>${escape(t.projects.label)}</p>${heading("h2", t.projects)}
        <p>${escape(t.projects.intro)}</p>${list(PROJECTS.map(pr => `<a href="${pr.to.startsWith("#") ? `${BASE}${pre}` : pr.to}">${escape(pr.name)}</a>${pr.sample ? ` (${escape(t.hero.sample)})` : ""}: ${escape(t.projects.items[pr.key])}`))}
      </section>
      <section id="precios">
        <p>${escape(p.label)}</p>${heading("h2", p)}
        <p>${escape(p.intro)}</p>
        ${priceBlock(p.packages, PACK_PRICES.map(x => x.price), p)}
        <h3>${escape(p.brandTitle)} <em>${escape(p.brandTitleEm)}</em></h3>
        <p>${escape(p.brandIntro)}</p>${priceBlock(p.brandPackages, BRAND_PRICES, p)}
        <p><strong>${escape(p.maintenanceLabel)}</strong> · ${escape(p.maintenancePrice)} ${escape(p.maintenance)}</p>
        <p><strong>${escape(p.extrasLabel)}</strong> · ${p.extras.map((name, i) => `${escape(name)}: ${euros(EXTRA_PRICES[i])}`).join(" · ")}</p>
      </section>
      <section id="proceso">
        <p>${escape(t.process.label)}</p>${heading("h2", t.process)}
        <p>${escape(t.process.intro)}</p>
        <ol>${t.process.steps.map(s => `<li><strong>${escape(s.title)}</strong> (${escape(s.time)}): ${escape(s.text)}</li>`).join("")}</ol>
      </section>
      <section id="estudio">
        <p>${escape(t.studio.label)}</p>${heading("h2", t.studio)}
        <blockquote>${escape(t.studio.quote)}</blockquote>
        <p>${escape(t.studio.p1)}</p>
        <p>${escape(t.studio.p2)}</p>${list(t.studio.facts.map(([k, v]) => `<strong>${escape(k)}</strong>: ${escape(v)}`))}
      </section>
      <section id="preguntas">
        <p>${escape(t.faq.label)}</p>${heading("h2", t.faq)}
        ${t.faq.items.map(f => `<h3>${escape(f.q)}</h3>\n        <p>${escape(f.a)}</p>`).join("\n        ")}
      </section>
      <section id="contacto">
        <p>${escape(t.contact.label)}</p>
        <h2>${escape(t.contact.title)}</h2>
        <p>${escape(t.start.title1)} ${escape(t.start.titleEm)}: ${escape(t.start.meta)}. ${emailLink}</p>
        <p>${escape(t.contact.whatsappLead)} <a href="https://wa.me/${WHATSAPP}">WhatsApp</a></p>
        <p><a href="${BASE}${pre}cuestionario/">${escape(t.contact.brief)}</a> · <a href="${INSTAGRAM_URL}">Instagram</a></p>
        <p>${escape(t.chrome.footer)} · <a href="${BASE}${pre}privacidad/">${escape(t.chrome.privacy)}</a> · <a href="${BASE}blog/">Blog</a></p>
      </section>
      <section id="crear-cv">
        <p>${escape(t.cv.pill)}</p>${heading("h2", t.cv)}
        <p>${escape(t.cv.text)}</p>${list(t.cv.points.map(escape))}
        <p><a href="${BASE}${pre}crear-cv/">${escape(t.cv.cta)}</a></p>${lang === "es" ? `
        <p><a href="${BASE}crear-portfolio/">Crea tu portfolio gratis</a>: fotos, dibujos, uñas, tatuajes o música, en PDF o en imágenes para Instagram.</p>` : ""}
      </section>
    </div>`;
}

function builderContent(lang) {
  const t = DICTS[lang];
  return `<div class="seo-fallback is-full">
      <p>${escape(t.builder.eyebrow)}</p>
      <h1>${t.builder.lines.map(escape).join(" ")}</h1>
      <p>${escape(t.builder.subtitle)}</p>${list(t.cv.points.map(escape))}
      <h2>${escape(t.builder.faqTitle.join(" "))}</h2>
      ${t.builder.faqItems.map(x => `<h3>${escape(x.q)}</h3><p>${escape(x.a)}</p>`).join("\n      ")}
      <p><a href="${BASE}${lang === "es" ? "" : `${lang}/`}">Casa Iglesias</a> · ${emailLink}</p>
    </div>`;
}

function privacyContent(lang) {
  const t = DICTS[lang].privacy;
  const fill = (text) => escape(text).replaceAll("{email}", emailLink).replaceAll("{aepd}", `<a href="https://www.aepd.es/">${escape(t.aepd)}</a>`);
  return `<div class="seo-fallback is-full">
      <p>${escape(t.eyebrow)}</p>
      <h1>${t.lines.map(escape).join(" ")}</h1>
      <p>${escape(t.subtitle)}</p>${t.translationNote ? `\n      <p>${escape(t.translationNote)}</p>` : ""}
      <h2>${escape(t.label1)}</h2>
      ${t.sections.map(sec => `<h3${sec.id ? ` id="${sec.id}"` : ""}>${escape(sec.h)}</h3>${(sec.p ?? []).map(x => `<p>${fill(x)}</p>`).join("")}${sec.list ? list(sec.list.map(([b, x]) => `<strong>${escape(b)}</strong> ${fill(x)}`)) : ""}${(sec.after ?? []).map(x => `<p>${fill(x)}</p>`).join("")}`).join("\n      ")}
      <h2>${escape(t.label2)}</h2>
      ${t.legal.map(x => `<p>${fill(x)}</p>`).join("\n      ")}
    </div>`;
}
function portfolioContent() {
  return `<div class="seo-fallback is-full">
      <p>${escape(PF.eyebrow)}</p>
      <h1>Crea tu portfolio gratis</h1>
      <p>${escape(PF.subtitle)}</p>
      <h2>Cómo hacer tu portafolio en ${PF.steps.length} pasos</h2>
      <ol>${PF.steps.map(x => `<li>${escape(x)}</li>`).join("")}</ol>
      <h2>Un portfolio para lo que hagas</h2>${list(PF.topics.map(x => `<strong>${escape(x.label)}:</strong> ${escape(x.ideas.join(", "))}`))}
      <h2>Preguntas frecuentes</h2>
      ${PF.faq.map(x => `<h3>${escape(x.q)}</h3><p>${escape(x.a)}</p>`).join("\n      ")}
      <p><a href="${BASE}">Casa Iglesias</a> · <a href="${BASE}crear-cv/">${escape(PF.cvLinkCta)}</a> · ${emailLink}</p>
    </div>`;
}
// Ficha para buscadores: herramienta gratuita + preguntas frecuentes
const portfolioJson = () => JSON.stringify([
  { "@context": "https://schema.org", "@type": "WebApplication", name: "Crea tu portfolio gratis", alternateName: "Creador de portafolios gratis", description: PF.description,
    url: `${SITE}crear-portfolio/`, inLanguage: "es", applicationCategory: "DesignApplication", operatingSystem: "Web",
    isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, creator: { "@id": `${SITE}#estudio` } },
  { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: PF.faq.map(x => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) },
]);
const contentFor = (route, lang) => route === "" ? homeContent(lang) : route === "crear-cv" ? builderContent(lang) : route === "crear-portfolio" ? portfolioContent() : route === "privacidad" ? privacyContent(lang) : undefined;
const template = readFileSync(join(dist, "index.html"), "utf8");

const rssLink = `\n    <link rel="alternate" type="application/rss+xml" title="Blog de Casa Iglesias" href="${SITE}blog/feed.xml" />`;

// ---------- Idiomas ----------
// El español vive en la raíz; los demás idiomas en /en/, /it/, /de/, /fr/ y /he/ (mismas páginas).
// Los textos de la web están en src/i18n; aquí solo el título y la descripción para Google.
const LOCALIZED = ["", "crear-cv", "cuestionario", "privacidad", "baja"];
const OG_LOCALE = { es: "es_ES", en: "en_GB", it: "it_IT", de: "de_DE", fr: "fr_FR", he: "he_IL" };
const LANG_PAGES = {
  en: {
    baja: { title: "Unsubscribe from the newsletter — Casa Iglesias", description: "Unsubscribe from the newsletter." },
    "": { title: "Casa Iglesias — Web design studio in Tenerife", description: "Fast, made-to-measure websites for businesses in Tenerife and the Canary Islands. Bars, salons, garages and shops: ready in a week, from €99." },
    "crear-cv": { title: "Create your CV for free — Casa Iglesias", description: "Free tool to create your CV live, with your logo and colour, and download it as a PDF. No sign-up and your data never leaves your browser." },
    privacidad: { title: "Privacy and legal notice — Casa Iglesias", description: "What data the Casa Iglesias website stores, what it is used for and how to ask for it to be deleted." },
    cuestionario: { title: "Questionnaire to start your website — Casa Iglesias", description: "Tell me about your business in ten minutes and I'll prepare a tailor-made proposal." },
    nav: ["Home", "Pricing", "Blog (in Spanish)", "Book a call", "Privacy"],
  },
  it: {
    baja: { title: "Annulla l'iscrizione alla newsletter — Casa Iglesias", description: "Annulla l'iscrizione alla newsletter." },
    "": { title: "Casa Iglesias — Web design a Tenerife", description: "Siti web veloci e su misura per attività di Tenerife e delle Canarie. Bar, parrucchieri, officine e negozi: pronti in una settimana, da 99 €." },
    "crear-cv": { title: "Crea il tuo CV gratis — Casa Iglesias", description: "Strumento gratuito per creare il tuo CV in diretta, con logo e colore, e scaricarlo in PDF. Senza registrazione: i tuoi dati restano nel tuo browser." },
    privacidad: { title: "Privacy e note legali — Casa Iglesias", description: "Quali dati conserva il sito di Casa Iglesias, a cosa servono e come chiederne la cancellazione." },
    cuestionario: { title: "Questionario per iniziare il tuo sito — Casa Iglesias", description: "Raccontami la tua attività in dieci minuti e preparo una proposta su misura." },
    nav: ["Home", "Prezzi", "Blog (in spagnolo)", "Prenota una call", "Privacy"],
  },
  de: {
    baja: { title: "Vom Newsletter abmelden — Casa Iglesias", description: "Vom Newsletter abmelden." },
    "": { title: "Casa Iglesias — Webdesign auf Teneriffa", description: "Schnelle, maßgeschneiderte Websites für Unternehmen auf Teneriffa und den Kanaren. Bars, Friseure, Werkstätten und Läden: in einer Woche fertig, ab 99 €." },
    "crear-cv": { title: "Erstelle deinen Lebenslauf kostenlos — Casa Iglesias", description: "Kostenloses Tool, um deinen Lebenslauf live mit Logo und Farbe zu erstellen und als PDF herunterzuladen. Ohne Anmeldung, deine Daten bleiben im Browser." },
    privacidad: { title: "Datenschutz und Impressum — Casa Iglesias", description: "Welche Daten die Website von Casa Iglesias speichert, wofür sie genutzt werden und wie du ihre Löschung verlangst." },
    cuestionario: { title: "Fragebogen für deine neue Website — Casa Iglesias", description: "Erzähl mir in zehn Minuten von deinem Unternehmen und ich bereite ein maßgeschneidertes Angebot vor." },
    nav: ["Startseite", "Preise", "Blog (auf Spanisch)", "Gespräch buchen", "Datenschutz"],
  },
  fr: {
    baja: { title: "Se désinscrire de la newsletter — Casa Iglesias", description: "Se désinscrire de la newsletter." },
    "": { title: "Casa Iglesias — Création de sites web à Tenerife", description: "Sites web rapides et sur mesure pour les entreprises de Tenerife et des Canaries. Bars, salons de coiffure, garages et boutiques : prêts en une semaine, dès 99 €." },
    "crear-cv": { title: "Créez votre CV gratuitement — Casa Iglesias", description: "Outil gratuit pour créer votre CV en direct, avec votre logo et votre couleur, et le télécharger en PDF. Sans inscription ni envoi de données." },
    privacidad: { title: "Confidentialité et mentions légales — Casa Iglesias", description: "Quelles données le site de Casa Iglesias conserve, à quoi elles servent et comment demander leur suppression." },
    cuestionario: { title: "Questionnaire pour lancer votre site — Casa Iglesias", description: "Parlez-moi de votre entreprise en dix minutes et je prépare une proposition sur mesure." },
    nav: ["Accueil", "Tarifs", "Blog (en espagnol)", "Réserver un appel", "Confidentialité"],
  },
  he: {
    baja: { title: "ביטול הרשמה לניוזלטר — Casa Iglesias", description: "ביטול הרשמה לניוזלטר." },
    "": { title: "Casa Iglesias — סטודיו לעיצוב ופיתוח אתרים בטנריפה", description: "אתרים מהירים ומותאמים אישית לעסקים בטנריפה ובאיים הקנריים. ברים, מספרות, מוסכים וחנויות: מוכן תוך שבוע, החל מ-99 €." },
    "crear-cv": { title: "יצירת קורות חיים בחינם — Casa Iglesias", description: "כלי חינמי ליצירת קורות חיים בזמן אמת, עם לוגו וצבע, והורדה כ-PDF. בלי הרשמה, והמידע נשאר בדפדפן שלכם." },
    privacidad: { title: "פרטיות ומידע משפטי — Casa Iglesias", description: "איזה מידע האתר של Casa Iglesias שומר, למה הוא משמש ואיך מבקשים למחוק אותו." },
    cuestionario: { title: "שאלון להתחלת האתר שלכם — Casa Iglesias", description: "ספרו לי על העסק בעשר דקות ואכין הצעה מותאמת אישית." },
    nav: ["דף הבית", "מחירים", "בלוג (בספרדית)", "קביעת שיחה", "פרטיות"],
  },
};
const LANGS = ["es", ...Object.keys(LANG_PAGES)];
// Migas de pan (Inicio › página) para las herramientas y la privacidad
const CRUMB_ROUTES = ["crear-cv", "crear-portfolio", "privacidad"];
const crumbsJson = (lang, route, title) => JSON.stringify({
  "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: lang === "es" ? "Inicio" : LANG_PAGES[lang].nav[0], item: pageUrl(lang, "") },
    { "@type": "ListItem", position: 2, name: title.split(" — ")[0], item: pageUrl(lang, route) },
  ],
});
const pageUrl = (lang, route) => `${SITE}${lang === "es" ? "" : `${lang}/`}${route ? `${route}/` : ""}`;
const hreflang = (route) => !LOCALIZED.includes(route) ? "" : LANGS.map(l => `
    <link rel="alternate" hreflang="${l}" href="${pageUrl(l, route)}" />`).join("")
  + `
    <link rel="alternate" hreflang="x-default" href="${pageUrl("es", route)}" />`;

// La captura del inicio se pide nada más empezar (en ordenador es lo más grande que se ve al abrir la web)
const heroPreload = `
    <link rel="preload" as="image" href="${BASE}proyectos/brizna.webp" type="image/webp" media="(min-width: 1001px)" fetchpriority="high" />`;

// content: HTML propio para el bloque de buscadores (los artículos llevan su texto completo)
function pageHtml(route, { title, description, index, jsonLd, content, ogType }, lang = "es") {
  const url = pageUrl(lang, route);
  const ld = route === "" ? studioJson(lang, description) : route === "crear-cv" ? cvToolJson(lang, title, description) : route === "crear-portfolio" ? portfolioJson() : jsonLd;
  let html = template
    .replace('<meta property="og:type" content="website" />', `<meta property="og:type" content="${ogType ?? "website"}" />`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${escape(description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${escape(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${escape(description)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/\s*<meta property="og:locale" content="[^"]*" \/>/, "")
    .replace("</head>", `${securityMeta}${rssLink}${route === "" && index ? heroPreload : ""}${index ? hreflang(route) : ""}\n    <meta property="og:locale" content="${OG_LOCALE[lang]}" />${ld ? `\n    <script type="application/ld+json">${ld}</script>` : ""}${CRUMB_ROUTES.includes(route) ? `\n    <script type="application/ld+json">${crumbsJson(lang, route, title)}</script>` : ""}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${content ?? fallback(title, description, lang)}</div>`);
  if (lang !== "es") html = html.replace(/<html lang="es"[^>]*>/, `<html lang="${lang}"${lang === "he" ? ' dir="rtl"' : ""}>`);
  if (!index) html = html.replace("<head>", '<head>\n    <meta name="robots" content="noindex, nofollow" />');
  return html;
}

for (const [route, meta] of Object.entries(pages)) {
  const folder = route ? join(dist, route) : dist;
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "index.html"), pageHtml(route, { ...meta, content: contentFor(route, "es") }));
}
// Las mismas páginas en los otros idiomas
for (const lang of Object.keys(LANG_PAGES)) {
  for (const route of LOCALIZED) {
    const folder = join(dist, lang, route);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "index.html"), pageHtml(route, { ...pages[route], ...LANG_PAGES[lang][route], content: contentFor(route, lang) }, lang));
  }
}

// Página de error: nunca debe aparecer en Google
writeFileSync(join(dist, "404.html"), pageHtml("", { ...pages[""], title: "Página no encontrada — Casa Iglesias", index: false })
  .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, "")
  .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, ""));

// ---------- Blog ----------
// Los artículos son archivos .md en src/content/blog (ver src/lib/blog.ts para el formato)
const postsDir = join(app, "src", "content", "blog");
const parsePost = (file) => {
  const raw = readFileSync(join(postsDir, file), "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta = {};
  for (const line of (match?.[1] ?? "").split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  const body = (match?.[2] ?? raw).trim();
  return {
    slug: file.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, ""),
    title: meta.titulo ?? "Sin título",
    date: meta.fecha ?? new Date().toISOString().slice(0, 10),
    summary: meta.resumen ?? "",
    tags: (meta.etiquetas ?? "").split(",").map(t => t.trim()).filter(Boolean),
    html: marked.parse(body, { gfm: true }).replace(/href="\/(?!\/)/g, `href="${BASE}`),
  };
};
const posts = existsSync(postsDir)
  ? readdirSync(postsDir).filter(f => f.endsWith(".md")).map(parsePost).sort((a, b) => b.date.localeCompare(a.date))
  : [];
const day = (date) => date.slice(0, 10);
const author = { "@type": "Person", "@id": `${SITE}#mario`, name: "Mario Iglesias Martínez", url: SITE };

for (const post of posts) {
  const route = `blog/${post.slug}`;
  const folder = join(dist, route);
  mkdirSync(folder, { recursive: true });
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    datePublished: day(post.date),
    dateModified: day(post.date),
    inLanguage: "es",
    keywords: post.tags.join(", "),
    url: `${SITE}${route}/`,
    mainEntityOfPage: `${SITE}${route}/`,
    image: `${SITE}og-imagen.jpg`,
    author,
    publisher: author,
    isPartOf: { "@type": "Blog", name: "Blog de Casa Iglesias", url: `${SITE}blog/` },
  });
  // Migas de pan (Inicio › Blog › artículo) para que Google las enseñe en los resultados
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Inicio", item: SITE },
    { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}blog/` },
    { "@type": "ListItem", position: 3, name: post.title, item: `${SITE}${route}/` },
  ] };
  const cierre = cierreBlog(post);
  const content = `<article class="seo-fallback is-article">
      <p><a href="${BASE}blog/">BLOG</a> · ${day(post.date)}</p>
      <h1>${escape(post.title)}</h1>
      <p>${escape(post.summary)}</p>
      ${post.html}
      <aside>
        <h2>${escape(cierre.title)}</h2>
        <p>${escape(cierre.text)}</p>
        <p><a href="${BASE}#precios">${CIERRE_BOTONES.prices}</a> · <a href="${escape(cierre.whatsapp)}">${CIERRE_BOTONES.whatsapp}</a></p>
      </aside>
      <nav aria-label="${CIERRE_BOTONES.related}">
        <p>${CIERRE_BOTONES.related}</p>
        <ul>${relacionados(post, posts).map(r => `<li><a href="${BASE}blog/${r.slug}/">${escape(r.title)}</a></li>`).join("")}</ul>
      </nav>
      <p>Mario Iglesias · Escrito con ayuda de IA (Claude).</p>
    </article>`;
  writeFileSync(join(folder, "index.html"), pageHtml(route, { title: post.title.length > 44 ? post.title : `${post.title} — Casa Iglesias`, description: post.summary, index: true, jsonLd: `[${jsonLd},${JSON.stringify(crumbs)}]`, content, ogType: "article" }));
}

// Portada del blog: lista de artículos también dentro del HTML
{
  const blogJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog de Casa Iglesias",
    url: `${SITE}blog/`,
    inLanguage: "es",
    author,
    blogPost: posts.map(p => ({ "@type": "BlogPosting", headline: p.title, datePublished: day(p.date), url: `${SITE}blog/${p.slug}/` })),
  });
  const content = `<div class="seo-fallback">
      <p>BLOG — CASA IGLESIAS</p>
      <h1>Ideas para tu negocio</h1>
      <p>${escape(pages.blog.description)}</p>
      <ul>${posts.map(p => `<li><a href="${BASE}blog/${p.slug}/">${escape(p.title)}</a> (${day(p.date)})</li>`).join("")}</ul>
    </div>`;
  writeFileSync(join(dist, "blog", "index.html"), pageHtml("blog", { ...pages.blog, jsonLd: blogJson, content }));
}

// Canal RSS para quien quiera seguir la bitácora
const rssDate = (date) => new Date(`${day(date)}T${date.slice(11, 16) || "12:00"}:00Z`).toUTCString();
const cdata = (text) => `<![CDATA[${text.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
mkdirSync(join(dist, "blog"), { recursive: true });
writeFileSync(join(dist, "blog", "feed.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>Blog de Casa Iglesias</title>
  <link>${SITE}blog/</link>
  <atom:link href="${SITE}blog/feed.xml" rel="self" type="application/rss+xml" />
  <description>${escape(pages.blog.description)}</description>
  <language>es</language>
${posts.map(p => `  <item>
    <title>${escape(p.title)}</title>
    <link>${SITE}blog/${p.slug}/</link>
    <guid isPermaLink="true">${SITE}blog/${p.slug}/</guid>
    <pubDate>${rssDate(p.date)}</pubDate>
    <description>${escape(p.summary)}</description>
    <content:encoded>${cdata(p.html)}</content:encoded>
  </item>`).join("\n")}
</channel>
</rss>
`);

// Mapa del sitio para Google Search Console
const today = new Date().toISOString().slice(0, 10);
// Archivos de los que sale cada página: su fecha es la del último commit que tocó alguno de ellos
const SOURCES = {
  "": ["src/pages/Home.tsx", "src/components/HomeSections.tsx", "src/content/portada.ts"],
  "crear-cv": ["src/pages/BuilderPage.tsx"],
  "crear-portfolio": ["src/pages/PortfolioPage.tsx", "src/content/portfolio.ts"],
  privacidad: ["src/pages/PrivacyPage.tsx"],
  blog: ["src/pages/BlogPage.tsx", "src/content/blog"],
};
const lastChange = (route) => {
  try { return execFileSync("git", ["log", "-1", "--format=%cs", "--", ...(SOURCES[route] ?? [])], { cwd: app, encoding: "utf8" }).trim() || today; }
  catch { return today; }
};
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(pages).filter(([, meta]) => meta.index).map(([route]) => `  <url><loc>${SITE}${route ? `${route}/` : ""}</loc><lastmod>${lastChange(route)}</lastmod></url>`).join("\n")}
${Object.keys(LANG_PAGES).flatMap(lang => LOCALIZED.filter(route => pages[route]?.index).map(route => `  <url><loc>${pageUrl(lang, route)}</loc><lastmod>${lastChange(route)}</lastmod></url>`)).join("\n")}
${posts.map(p => `  <url><loc>${SITE}blog/${p.slug}/</loc><lastmod>${day(p.date)}</lastmod></url>`).join("\n")}
</urlset>
`);

// ---------- llms.txt: resumen de la web en texto sencillo para ChatGPT, Perplexity, Claude y otras IA ----------
// Todo sale de los mismos textos y precios que se ven en la web: si cambian allí, cambian aquí.
{
  const t = es, p = t.pricing;
  const pack = (x, price) => `- **${x.name}** — ${euros(price)} + IGIC · ${p.delivery.toLowerCase()} ${x.time}. ${x.for ?? ""} Incluye: ${x.items.join("; ")}.`;
  const txt = `# Casa Iglesias

> Estudio de diseño y desarrollo web de Mario Iglesias Martínez en Santa Cruz de Tenerife (España). Hace webs, reservas online e identidad visual para negocios, con precio cerrado.

## Datos del estudio

- Responsable: Mario Iglesias Martínez (trabaja solo: el cliente habla siempre con él)
${t.studio.facts.map(([k, v]) => `- ${k.charAt(0) + k.slice(1).toLowerCase()}: ${v}`).join("\n")}
- Email: ${EMAIL}
- WhatsApp: +${WHATSAPP}
- Instagram: ${INSTAGRAM_URL}
- Web en: español, inglés, italiano, alemán, francés y hebreo (${LANGS.map(l => pageUrl(l, "")).join(", ")})

## Servicios y precios

${p.intro}

### Webs

${p.packages.map((x, i) => pack(x, PACK_PRICES[i].price)).join("\n")}

### Identidad visual (marca)

${p.brandIntro}

${p.brandPackages.map((x, i) => pack(x, BRAND_PRICES[i])).join("\n")}

### Otros

- Mantenimiento: ${p.maintenancePrice} ${p.maintenance}
- Extras: ${p.extras.map((name, i) => `${name} (${euros(EXTRA_PRICES[i])})`).join(", ")}

## Cómo trabaja

${t.process.steps.map((x, i) => `${i + 1}. **${x.title}** (${x.time}): ${x.text}`).join("\n")}

## Preguntas frecuentes

${t.faq.items.map(f => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## Proyectos

${PROJECTS.map(x => `- [${x.name}](${x.to.startsWith("http") ? x.to : SITE}): ${t.projects.items[x.key]}`).join("\n")}

## Páginas

- [Inicio](${SITE}): servicios, precios, proyectos, preguntas y reserva de una reunión gratis de 30 minutos.
- [Crear CV gratis](${SITE}crear-cv/): ${pages["crear-cv"].description}
- [Crear portfolio gratis](${SITE}crear-portfolio/): ${pages["crear-portfolio"].description}
- [Privacidad y aviso legal](${SITE}privacidad/)
- [Blog](${SITE}blog/): ${pages.blog.description}

## Artículos del blog

${posts.map(x => `- [${x.title}](${SITE}blog/${x.slug}/): ${x.summary}`).join("\n")}
`;
  writeFileSync(join(dist, "llms.txt"), txt);
}

// Direcciones antiguas (.html) → páginas nuevas. admin.html conserva el enlace de recuperación de contraseña.
// La lista de tareas y el panel personal pasaron al panel privado de Mario: sus direcciones llevan a la portada
const redirects = { "cv.html": "cv/", "tareas.html": "", "dashboard.html": "", "tareas/index.html": "", "panel/index.html": "", "crear-cv.html": "crear-cv/", "admin.html": "admin/" };
for (const [file, target] of Object.entries(redirects)) {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Casa Iglesias</title>
<link rel="canonical" href="${SITE}${target}">
<script>location.replace("${BASE}${target}" + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=${BASE}${target}"></head><body><a href="${BASE}${target}">Continuar</a></body></html>\n`);
}

// Se conservan las piezas de la versión publicada justo antes: quien tenga la web abierta
// al publicar puede seguir navegando. Las de versiones más antiguas se borran.
const assets = join(root, "assets");
if (existsSync(assets)) {
  const keep = new Set();
  const previous = existsSync(join(root, "index.html")) ? readFileSync(join(root, "index.html"), "utf8") : "";
  const pending = [...previous.matchAll(/assets\/([\w.-]+\.(?:js|css))/g)].map(m => m[1]);
  while (pending.length) {
    const file = pending.pop();
    if (keep.has(file) || !existsSync(join(assets, file))) continue;
    keep.add(file);
    if (file.endsWith(".js")) pending.push(...[...readFileSync(join(assets, file), "utf8").matchAll(/([\w-]+-[\w-]{8}\.(?:js|css))/g)].map(m => m[1]));
  }
  for (const file of readdirSync(assets)) if (!keep.has(file)) rmSync(join(assets, file), { force: true });
}
// Artículos del blog que ya no existen: se borran para que no queden publicados
const rootBlog = join(root, "blog");
if (existsSync(rootBlog)) {
  for (const entry of readdirSync(rootBlog, { withFileTypes: true })) {
    if (entry.isDirectory() && !existsSync(join(dist, "blog", entry.name))) rmSync(join(rootBlog, entry.name), { recursive: true, force: true });
  }
}
cpSync(dist, root, { recursive: true });
console.log("Web copiada a la raíz del repositorio.");
