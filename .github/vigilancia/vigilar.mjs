// Vigilancia de casaiglesias.es — SOLO MIRA Y AVISA.
// No cambia la web, ni la base de datos, ni el DNS, ni envía formularios reales:
// cualquier escritura hacia Supabase se intercepta en el navegador de pruebas y no sale.
//
// Uso:
//   node vigilar.mjs hora    → disponibilidad (web + Supabase). Rápido, sin navegador.
//   node vigilar.mjs semana  → informe completo: enlaces, errores, formularios, Instagram,
//                              certificado, librerías y velocidad (Lighthouse).
//
// Si hay problemas, abre (o actualiza) una incidencia en GitHub con la etiqueta «incidencia».
// En local, sin GITHUB_TOKEN, solo escribe el resultado en pantalla.

import { readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import tls from "node:tls";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB = "https://casaiglesias.es";
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
// Dirección de la base de datos: la misma que usa la web (src/config.ts)
const SUPABASE = readFileSync(join(RAIZ, "app/src/config.ts"), "utf8").match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
const MODO = process.argv[2] === "semana" ? "semana" : "hora";

// La clave pública de Supabase se lee de los datos de la web, src/config.ts (es pública a propósito)
const CLAVE = readFileSync(join(RAIZ, "app/src/config.ts"), "utf8").match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];

/** Cada comprobación añade aquí su resultado. nivel: "ok" | "aviso" | "fallo" */
const resultados = [];
const anotar = (grupo, nivel, texto) => resultados.push({ grupo, nivel, texto });

async function pedir(url, opciones = {}, segundos = 20) {
  const inicio = Date.now();
  try {
    const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(segundos * 1000), headers: { "user-agent": "CasaIglesias-vigilancia/1.0 (+https://casaiglesias.es)" }, ...opciones });
    return { estado: r.status, ms: Date.now() - inicio, r };
  } catch (e) {
    return { estado: 0, ms: Date.now() - inicio, error: e.name === "TimeoutError" ? "no responde (tiempo agotado)" : e.message };
  }
}

// ── 1. Disponibilidad ──────────────────────────────────────────────────────────────
async function disponibilidad() {
  for (const ruta of ["/", "/blog/", "/crear-cv/", "/admin/"]) {
    const { estado, ms, error } = await pedir(WEB + ruta);
    if (estado === 200) anotar("Disponibilidad", ms > 5000 ? "aviso" : "ok", `${ruta} responde 200 en ${ms} ms${ms > 5000 ? " (lenta)" : ""}`);
    else anotar("Disponibilidad", "fallo", `${ruta} → ${estado || error}`);
  }
  // Lectura pública en Supabase (también cuenta como actividad: evita que el plan gratis pause el proyecto)
  if (!CLAVE) return anotar("Disponibilidad", "fallo", "No encuentro la clave pública de Supabase en app/src/lib/supabase.ts");
  const { estado, ms, error } = await pedir(`${SUPABASE}/rest/v1/comments?select=id&limit=1`, { headers: { apikey: CLAVE, authorization: `Bearer ${CLAVE}` } });
  if (estado === 200) anotar("Disponibilidad", "ok", `Supabase responde 200 en ${ms} ms`);
  else anotar("Disponibilidad", "fallo", `Supabase → ${estado || error}${estado === 540 || estado === 503 ? " (¿proyecto pausado? Entra en el panel de Supabase)" : ""}`);
}

// ── 2. Certificado HTTPS ───────────────────────────────────────────────────────────
function certificado() {
  return new Promise(ok => {
    const s = tls.connect({ host: "casaiglesias.es", port: 443, servername: "casaiglesias.es", timeout: 15000 }, () => {
      const fin = new Date(s.getPeerCertificate().valid_to); s.end();
      const dias = Math.floor((fin - Date.now()) / 86400000);
      anotar("Certificado", dias < 21 ? "fallo" : "ok", `Caduca el ${fin.toISOString().slice(0, 10)} (quedan ${dias} días)${dias < 21 ? ": GitHub no lo ha renovado" : ""}`);
      ok();
    });
    s.on("error", e => { anotar("Certificado", "fallo", `No se puede comprobar: ${e.message}`); ok(); });
    s.on("timeout", () => { s.destroy(); anotar("Certificado", "fallo", "No responde"); ok(); });
  });
}

// ── 3. Enlaces rotos (internos y externos) ─────────────────────────────────────────
// Algunos sitios bloquean a los robots: si fallan, es solo un aviso para mirarlo a mano.
const BLOQUEAN_ROBOTS = /instagram\.com|wa\.me|whatsapp\.com|linkedin\.com|facebook\.com/;

async function enlaces(enlacesDelNavegador) {
  const sitemap = await pedir(`${WEB}/sitemap.xml`);
  if (sitemap.estado !== 200) return anotar("Enlaces", "fallo", `sitemap.xml → ${sitemap.estado || sitemap.error}`);
  const paginas = [...(await sitemap.r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const todos = new Map(); // enlace → página donde aparece
  const descargas = [];
  for (let i = 0; i < paginas.length; i += 8)
    descargas.push(...await Promise.all(paginas.slice(i, i + 8).map(async pagina => { const p = await pedir(pagina); return { pagina, p, html: p.estado === 200 ? await p.r.text() : "" }; })));
  for (const { pagina, p, html } of descargas) {
    if (p.estado !== 200) { anotar("Enlaces", "fallo", `Página del sitemap ${pagina} → ${p.estado || p.error}`); continue; }
    for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"#]+)/g)) {
      if (/^(mailto|tel|javascript):/.test(href)) continue;
      const url = new URL(href.replace(/&amp;/g, "&"), pagina).href;
      if (!todos.has(url)) todos.set(url, pagina);
    }
  }
  for (const [url, pagina] of enlacesDelNavegador) if (!todos.has(url)) todos.set(url, pagina);
  let malos = 0, bloqueados = 0;
  // Se revisan de 8 en 8 para no tardar demasiado (y sin saturar a nadie)
  const lista = [...todos];
  const comprobados = [];
  for (let i = 0; i < lista.length; i += 8)
    comprobados.push(...await Promise.all(lista.slice(i, i + 8).map(async ([url, pagina]) => ({ url, pagina, ...(await pedir(url, {}, 15)) }))));
  for (const { url, pagina, estado, error } of comprobados) {
    if (estado >= 200 && estado < 400) continue;
    const externo = !url.startsWith(WEB);
    // Instagram, WhatsApp, LinkedIn y Facebook bloquean a los robots (429, 403…).
    // Eso no es un enlace roto: solo avisamos si dicen claramente que no existe (404/410).
    if (externo && BLOQUEAN_ROBOTS.test(url) && estado !== 404 && estado !== 410) { bloqueados++; continue; }
    malos++;
    anotar("Enlaces", externo && BLOQUEAN_ROBOTS.test(url) ? "aviso" : "fallo", `${url} → ${estado || error} (en ${pagina.replace(WEB, "") || "/"})`);
  }
  anotar("Enlaces", "ok", `${paginas.length} páginas y ${todos.size} enlaces revisados, ${malos} con problemas${bloqueados ? ` (${bloqueados} de redes sociales no dejan comprobarse)` : ""}`);
}

// ── 4. Navegador: errores de JavaScript, formularios (sin enviar) e Instagram ─────
async function navegador() {
  const { chromium } = await import("playwright");
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); // CHROME_PATH: solo para probar en un ordenador
  const enlacesVistos = new Map();
  const escrituras = [];
  const nuevoContexto = async (ancho) => {
    const ctx = await b.newContext({ viewport: { width: ancho, height: 850 }, isMobile: ancho < 768, hasTouch: ancho < 768 });
    // Cookies rechazadas y sin intro: como una visita normal que ya ha entrado antes
    await ctx.addInitScript(() => { localStorage.setItem("ci-cookies", "no"); sessionStorage.setItem("mi-intro-seen", "true"); });
    // NADA se escribe en la base de datos: cualquier envío a Supabase se responde aquí mismo y no sale
    await ctx.route(/supabase\.co/, r => {
      if (r.request().method() === "GET") return r.continue();
      escrituras.push(r.request().url());
      return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });
    return ctx;
  };

  // 4a. Errores de JavaScript en las páginas clave, en móvil y ordenador
  const PAGINAS = ["/", "/en/", "/he/", "/blog/", "/blog/pedir-resenas-en-google/", "/crear-cv/", "/crear-portfolio/", "/cuestionario/", "/privacidad/", "/no-existe"];
  for (const ancho of [390, 1440]) {
    const ctx = await nuevoContexto(ancho);
    const p = await ctx.newPage();
    let errores = [];
    p.on("pageerror", e => errores.push(e.message));
    p.on("console", m => { if (m.type() === "error" && !/status of 404/.test(m.text())) errores.push(m.text()); });
    for (const ruta of PAGINAS) {
      errores = [];
      try {
        await p.goto(WEB + ruta, { waitUntil: "networkidle", timeout: 45000 });
        await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
        await p.waitForTimeout(500);
        if (ruta !== "/no-existe") for (const href of await p.evaluate(() => [...document.querySelectorAll("a[href]")].map(a => a.href).filter(h => /^https?:/.test(h))))
          if (!enlacesVistos.has(href.split("#")[0])) enlacesVistos.set(href.split("#")[0], WEB + ruta);
        const ancho_ = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (ancho_ > 0) anotar("Pantallas", "fallo", `${ruta} a ${ancho} px se mueve hacia los lados (${ancho_} px de más)`);
      } catch (e) { errores.push("no carga: " + e.message.split("\n")[0]); }
      if (errores.length) anotar("Errores JavaScript", "fallo", `${ruta} (${ancho} px): ${[...new Set(errores)].slice(0, 3).join(" | ").slice(0, 300)}`);
    }
    await ctx.close();
  }
  if (!resultados.some(r => r.grupo === "Errores JavaScript")) anotar("Errores JavaScript", "ok", `${PAGINAS.length} páginas × 2 tamaños sin errores`);
  if (!resultados.some(r => r.grupo === "Pantallas")) anotar("Pantallas", "ok", "Ninguna página se mueve hacia los lados (390 y 1440 px)");

  // 4b. Formularios: que no dejen enviar vacíos (no se envía nada de verdad)
  const ctx = await nuevoContexto(1280);
  const p = await ctx.newPage();
  const prueba = async (nombre, fn) => { try { await fn(); } catch (e) { anotar("Formularios", "fallo", `${nombre}: la prueba no pudo hacerse (${e.message.split("\n")[0].slice(0, 150)}). ¿Ha cambiado el formulario?`); } };
  await prueba("Contacto", async () => {
    await p.goto(WEB + "/#contacto", { waitUntil: "networkidle" });
    const pestaña = p.locator("#contacto [role=tab], #contacto button").filter({ hasText: /mensaje/i }).first();
    if (await pestaña.count()) { await pestaña.click(); await p.waitForTimeout(400); }
    const enviar = p.locator("#contacto form:visible button[type=submit]").first();
    const antes = escrituras.length;
    if (!(await enviar.isDisabled())) { await enviar.click(); await p.waitForTimeout(1200); }
    const salio = escrituras.length > antes;
    anotar("Formularios", salio ? "fallo" : "ok", salio ? "Contacto: intenta enviarse con el formulario vacío" : "Contacto: con el formulario vacío no se envía");
  });
  await prueba("Boletín", async () => {
    await p.goto(WEB + "/", { waitUntil: "networkidle" });
    const f = p.locator("form").filter({ has: p.locator("input[type=email]") }).last();
    await f.scrollIntoViewIfNeeded();
    await f.locator("input[type=email]").fill("prueba@example.com");
    const antes = escrituras.filter(u => !u.includes("/rpc/get_available_days")).length;
    await f.locator("button[type=submit]").click(); await p.waitForTimeout(1200);
    const salio = escrituras.filter(u => !u.includes("/rpc/get_available_days")).length > antes;
    anotar("Formularios", salio ? "fallo" : "ok", salio ? "Boletín: intenta apuntar sin marcar la casilla de consentimiento" : "Boletín: sin la casilla de consentimiento no se apunta");
  });
  await prueba("Reserva", async () => {
    await p.goto(WEB + "/", { waitUntil: "networkidle" });
    await p.locator("a[href='#reservar']").first().click(); await p.waitForTimeout(2000);
    const botones = await p.locator("#reservar button:visible").count();
    anotar("Formularios", botones > 0 ? "ok" : "fallo", botones > 0 ? `Reserva: se abre (${botones} botones visibles)` : "Reserva: la sección no muestra botones");
  });
  await prueba("Cuestionario", async () => {
    await p.goto(WEB + "/cuestionario/", { waitUntil: "networkidle" });
    const antes = escrituras.length;
    const boton = p.locator("form button").filter({ hasText: /enviar|siguiente|continuar/i }).first();
    await boton.scrollIntoViewIfNeeded(); await boton.click(); await p.waitForTimeout(800);
    anotar("Formularios", escrituras.length > antes ? "fallo" : "ok", escrituras.length > antes ? "Cuestionario: intenta enviarse vacío" : "Cuestionario: vacío no se envía");
  });
  // 4c. Instagram: al pulsar, salen las fotos (conexión con Behold)
  await prueba("Instagram", async () => {
    await p.goto(WEB + "/", { waitUntil: "networkidle" });
    const boton = p.locator(".ci-insta-load button").first();
    await boton.scrollIntoViewIfNeeded(); await boton.click(); await p.waitForTimeout(4000);
    const fotos = await p.evaluate(() => [...document.querySelectorAll("[class*=insta] img")].filter(i => i.complete && i.naturalWidth > 0).length);
    anotar("Integraciones", fotos > 0 ? "ok" : "fallo", fotos > 0 ? `Instagram: ${fotos} fotos cargadas` : "Instagram: al pulsar no sale ninguna foto (¿Behold o la función instagram?)");
  });
  await ctx.close();
  await b.close();
  return enlacesVistos;
}

// ── 5. Librerías con fallos de seguridad conocidos ─────────────────────────────────
function librerias() {
  let salida;
  try { salida = execFileSync("npm", ["audit", "--omit=dev", "--json"], { cwd: join(RAIZ, "app"), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); }
  catch (e) { salida = e.stdout; } // npm audit sale con error cuando encuentra algo
  try {
    const v = JSON.parse(salida).metadata.vulnerabilities;
    const graves = (v.high || 0) + (v.critical || 0);
    anotar("Librerías", graves ? "fallo" : v.moderate ? "aviso" : "ok", `npm audit: ${v.critical || 0} críticas, ${v.high || 0} altas, ${v.moderate || 0} medias, ${v.low || 0} bajas`);
  } catch { anotar("Librerías", "aviso", "No se pudo leer el resultado de npm audit"); }
}

// ── 6. Velocidad (Lighthouse, móvil, laboratorio) ──────────────────────────────────
// Lighthouse varía de una vez a otra: por eso solo avisa, y con márgenes amplios.
async function velocidad() {
  const { chromium } = await import("playwright");
  for (const ruta of ["/", "/blog/pedir-resenas-en-google/"]) {
    const archivo = join(RAIZ, `lighthouse-${ruta === "/" ? "portada" : "articulo"}.json`);
    try {
      execFileSync("npx", ["--no-install", "lighthouse", WEB + ruta, "--quiet", "--output=json", `--output-path=${archivo}`, "--chrome-flags=--headless=new --no-sandbox"], { cwd: dirname(fileURLToPath(import.meta.url)), env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath() }, stdio: "ignore", timeout: 180000 });
      const d = JSON.parse(readFileSync(archivo, "utf8")), a = d.audits;
      const nota = Math.round(d.categories.performance.score * 100), lcp = a["largest-contentful-paint"].numericValue, cls = a["cumulative-layout-shift"].numericValue;
      const mal = nota < 80 || lcp > 4000 || cls > 0.1;
      anotar("Velocidad", mal ? "aviso" : "ok", `${ruta} (móvil): nota ${nota}, LCP ${(lcp / 1000).toFixed(1)} s, CLS ${cls.toFixed(2)}${mal ? " · por debajo de lo habitual (portada 92–93, LCP 2,5–2,7 s el 8/12/2026)" : ""}`);
    } catch (e) { anotar("Velocidad", "aviso", `${ruta}: Lighthouse no pudo medir (${e.message.split("\n")[0].slice(0, 120)})`); }
  }
}

// ── Incidencias en GitHub ──────────────────────────────────────────────────────────
async function github(ruta, metodo = "GET", cuerpo) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${ruta}`, {
    method: metodo, headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!r.ok) throw new Error(`GitHub ${metodo} ${ruta} → ${r.status}`);
  return r.status === 204 ? null : r.json();
}

function informe(titulo) {
  const icono = { ok: "✅", aviso: "⚠️", fallo: "❌" };
  const grupos = [...new Set(resultados.map(r => r.grupo))];
  let md = `## ${titulo}\n\n_${new Date().toLocaleString("es-ES", { timeZone: "Atlantic/Canary" })} (hora de Canarias)_\n\n`;
  for (const g of grupos) {
    md += `### ${g}\n`;
    for (const r of resultados.filter(x => x.grupo === g)) md += `- ${icono[r.nivel]} ${r.texto}\n`;
    md += "\n";
  }
  return md + "---\nEsta comprobación solo mira y avisa: no cambia nada en la web. Qué hacer: `informes/PLAN-MANTENIMIENTO-2026-12-08.md`, apartado 6.\n";
}

async function avisar() {
  const problemas = resultados.filter(r => r.nivel !== "ok");
  const titulo = MODO === "hora"
    ? (problemas.length ? "🔴 La web o Supabase no responden bien" : "Comprobación de cada hora")
    : `Informe semanal: ${problemas.filter(r => r.nivel === "fallo").length} fallos y ${problemas.filter(r => r.nivel === "aviso").length} avisos`;
  const md = informe(titulo);
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) return console.log("(Sin GITHUB_TOKEN: no se abre ninguna incidencia)");

  // La etiqueta «incidencia» se crea la primera vez
  await github("/labels", "POST", { name: "incidencia", color: "5E1624", description: "Problema detectado en la web (vigilancia o a mano)" }).catch(() => {});
  const abiertas = await github("/issues?state=open&labels=incidencia&per_page=50");
  const clave = MODO === "hora" ? "[vigilancia-hora]" : "[vigilancia-semana]";
  const abierta = abiertas.find(i => i.body?.includes(clave));

  if (problemas.length) {
    if (abierta) await github(`/issues/${abierta.number}/comments`, "POST", { body: `Sigue pasando:\n\n${md}` });
    else await github("/issues", "POST", { title: titulo, labels: ["incidencia"], body: `${md}\n<!-- ${clave} -->` });
  } else if (abierta) {
    // Todo bien otra vez: se cierra la incidencia y queda en el historial
    await github(`/issues/${abierta.number}/comments`, "POST", { body: `Vuelve a funcionar bien.\n\n${md}` });
    await github(`/issues/${abierta.number}`, "PATCH", { state: "closed", state_reason: "completed" });
  }
}

// ── Principal ──────────────────────────────────────────────────────────────────────
await disponibilidad();
// Un fallo pasajero no debe despertar a nadie: si algo falla, se repite a los 90 segundos
if (resultados.some(r => r.nivel === "fallo")) {
  console.log("Algo falló: repito la prueba en 90 segundos…");
  await new Promise(r => setTimeout(r, 90000));
  resultados.length = 0;
  await disponibilidad();
}
if (MODO === "semana") {
  await certificado();
  const vistos = await navegador();
  await enlaces(vistos);
  librerias();
  await velocidad();
}
await avisar();
writeFileSync(join(RAIZ, "vigilancia-resultado.json"), JSON.stringify(resultados, null, 1));
// La tarea de GitHub sale en rojo si hay fallos (no por los avisos)
process.exitCode = resultados.some(r => r.nivel === "fallo") ? 1 : 0;
