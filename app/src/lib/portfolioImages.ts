// Crea las imágenes del portfolio para Instagram directamente en el navegador (sin enviar nada):
// un carrusel (1080×1350, una imagen por trabajo) y una historia (1080×1920).
// Cada imagen lleva abajo, pequeño, de dónde ha salido: así quien lo ve puede hacer el suyo.
import type { PortfolioData, PortfolioLook, PortfolioProject } from "./portfolioPdf";

export type ImageLabels = { cover: string; name: string; title: string; watermark: string; contactTitle: string; storyCta: string };
type Opts = { logo: string | null; color: string; look: PortfolioLook; labels: ImageLabels };
type Ctx = CanvasRenderingContext2D;

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';
const W = 1080;

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`400 80px "Cormorant Garamond"`),
      document.fonts.load(`400 40px Inter`),
      document.fonts.load(`600 80px Inter`),
    ]);
  } catch { /* si no cargan, se usan las de reserva */ }
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Pinta la foto recortada para llenar el hueco (como «cubrir»), con esquinas redondeadas si se pide. */
function drawCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, radius = 0) {
  let cw = img.naturalWidth, ch = cw * h / w;
  if (ch > img.naturalHeight) { ch = img.naturalHeight; cw = ch * w / h; }
  ctx.save();
  if (radius) { ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip(); }
  ctx.drawImage(img, (img.naturalWidth - cw) / 2, (img.naturalHeight - ch) / 2, cw, ch, x, y, w, h);
  ctx.restore();
}

/** Escribe texto en varias líneas. Devuelve dónde termina. */
function wrap(ctx: Ctx, text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 99) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  }
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  return y + lines.length * lineH;
}

const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) =>
  canvas.toBlob(b => b ? resolve(b) : reject(new Error("imagen")), "image/jpeg", .92));

function palette(o: Opts) {
  const bold = o.look === "bold";
  return {
    bold,
    bg: bold ? o.color : "#ffffff",
    ink: bold ? "#ffffff" : "#281c1e",
    muted: bold ? "rgba(255,255,255,.78)" : "#786468",
    accent: bold ? "#ffffff" : o.color,
    title: (size: number) => bold ? `600 ${size}px ${SANS}` : `400 ${size}px ${SERIF}`,
  };
}

function canvas(h: number) {
  const c = document.createElement("canvas");
  c.width = W; c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function watermark(ctx: Ctx, h: number, p: ReturnType<typeof palette>, text: string) {
  ctx.font = `500 26px ${SANS}`;
  ctx.fillStyle = p.muted;
  ctx.textAlign = "center";
  ctx.fillText(text, W / 2, h - 44);
  ctx.textAlign = "left";
}

const meta = (p: PortfolioProject) => [p.client, p.year].map(s => s.trim()).filter(Boolean).join(" · ");

/** Carrusel: portada + una imagen por trabajo + contacto. */
export async function makeCarousel(pf: PortfolioData, o: Opts): Promise<Blob[]> {
  await fontsReady();
  const H = 1350, M = 90, p = palette(o), L = o.labels;
  const name = pf.name.trim() || L.name;
  const out: Blob[] = [];

  // Portada
  {
    const [c, ctx] = canvas(H);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    if (!p.bold) { ctx.fillStyle = o.color; ctx.fillRect(0, 0, W, 18); }
    if (o.logo) {
      try {
        const img = await loadImg(o.logo);
        const s = Math.min(260 / img.naturalWidth, 120 / img.naturalHeight);
        ctx.drawImage(img, M, 100, img.naturalWidth * s, img.naturalHeight * s);
      } catch { /* sin logo */ }
    }
    ctx.font = `600 26px ${SANS}`; ctx.fillStyle = p.accent; ctx.textAlign = "right";
    ctx.fillText(L.cover, W - M, 130); ctx.textAlign = "left";
    // Foto del primer trabajo como adorno de la portada
    const first = pf.projects.find(x => x.photo);
    let y = 560;
    if (first?.photo) {
      try { drawCover(ctx, await loadImg(first.photo), M, 230, W - M * 2, 400, p.bold ? 28 : 0); y = 740; } catch { /* sin foto */ }
    }
    ctx.fillStyle = p.ink; ctx.font = p.title(p.bold ? 96 : 110);
    y = wrap(ctx, p.bold ? name.toUpperCase() : name, M, y, W - M * 2, p.bold ? 100 : 108, 3);
    if (pf.role.trim()) { ctx.font = `400 36px ${SANS}`; ctx.fillStyle = p.muted; y = wrap(ctx, pf.role.trim(), M, y + 16, W - M * 2, 48, 2); }
    ctx.fillStyle = p.accent; ctx.fillRect(M, y + 30, 120, 5);
    if (pf.bio.trim()) { ctx.font = `400 32px ${SANS}`; ctx.fillStyle = p.ink; wrap(ctx, pf.bio.trim(), M, y + 110, W - M * 2, 46, 4); }
    watermark(ctx, H, p, L.watermark);
    out.push(await toBlob(c));
  }

  // Un trabajo por imagen
  for (const [i, pr] of pf.projects.entries()) {
    const [c, ctx] = canvas(H);
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    let y = 150;
    if (pr.photo) {
      try {
        const img = await loadImg(pr.photo);
        if (p.bold) drawCover(ctx, img, M, M, W - M * 2, 820, 28);
        else drawCover(ctx, img, 0, 0, W, 880);
        y = p.bold ? M + 820 + 110 : 880 + 110;
      } catch { /* sin foto */ }
    }
    ctx.font = `600 28px ${SANS}`; ctx.fillStyle = p.accent;
    ctx.fillText(String(i + 1).padStart(2, "0"), M, y - 8);
    ctx.fillStyle = p.ink; ctx.font = p.title(p.bold ? 62 : 72);
    y = wrap(ctx, pr.title.trim() || L.title, M + 70, y, W - M * 2 - 70, p.bold ? 70 : 76, 2);
    if (meta(pr)) { ctx.font = `400 28px ${SANS}`; ctx.fillStyle = p.muted; y = wrap(ctx, meta(pr), M + 70, y + 4, W - M * 2 - 70, 38, 1); }
    if (pr.desc.trim()) { ctx.font = `400 30px ${SANS}`; ctx.fillStyle = p.ink; wrap(ctx, pr.desc.trim(), M + 70, y + 20, W - M * 2 - 70, 42, pr.photo ? 2 : 8); }
    watermark(ctx, H, p, L.watermark);
    out.push(await toBlob(c));
  }

  // Contacto
  const contact = [pf.email, pf.phone, pf.web, pf.location].map(s => s.trim()).filter(Boolean);
  if (contact.length) {
    const [c, ctx] = canvas(H);
    ctx.fillStyle = p.bold ? p.bg : o.color; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff"; ctx.font = p.title(p.bold ? 110 : 130);
    let y = wrap(ctx, L.contactTitle, M, 520, W - M * 2, 130);
    ctx.font = `400 40px ${SANS}`; y += 40;
    for (const line of contact) { ctx.fillText(line, M, y); y += 64; }
    watermark(ctx, H, { ...p, muted: "rgba(255,255,255,.75)" }, L.watermark);
    out.push(await toBlob(c));
  }
  return out;
}

/** Historia: nombre, hasta 4 fotos y cómo contactar. */
export async function makeStory(pf: PortfolioData, o: Opts): Promise<Blob> {
  await fontsReady();
  const H = 1920, M = 80, p = palette(o), L = o.labels;
  const name = pf.name.trim() || L.name;
  const [c, ctx] = canvas(H);
  ctx.fillStyle = p.bold ? p.bg : "#ffffff"; ctx.fillRect(0, 0, W, H);
  if (!p.bold) { ctx.fillStyle = o.color; ctx.fillRect(0, 0, W, 22); }

  ctx.font = `600 28px ${SANS}`; ctx.fillStyle = p.accent;
  ctx.fillText(L.storyCta.toUpperCase(), M, 230);
  ctx.fillStyle = p.ink; ctx.font = p.title(p.bold ? 92 : 104);
  let y = wrap(ctx, p.bold ? name.toUpperCase() : name, M, 340, W - M * 2, p.bold ? 96 : 104, 2);
  if (pf.role.trim()) { ctx.font = `400 36px ${SANS}`; ctx.fillStyle = p.muted; y = wrap(ctx, pf.role.trim(), M, y + 10, W - M * 2, 48, 2); }

  const photos = pf.projects.filter(x => x.photo).slice(0, 4);
  // Las fotos ocupan el hueco que queda, sin tapar el contacto de abajo
  const top = Math.max(y + 60, 600), gap = 20, cell = (W - M * 2 - gap) / 2;
  const room = H - 280 - top;
  const rows = photos.length > 2 ? 2 : 1;
  const rowH = Math.min(photos.length === 1 ? room : cell * 1.15, (room - gap * (rows - 1)) / rows);
  for (const [i, pr] of photos.entries()) {
    try {
      const img = await loadImg(pr.photo!);
      const one = photos.length === 1;
      const x = one ? M : M + (i % 2) * (cell + gap);
      const yy = top + Math.floor(i / 2) * (rowH + gap);
      drawCover(ctx, img, x, yy, one ? W - M * 2 : cell, rowH, 24);
    } catch { /* sin foto */ }
  }
  const contact = [pf.web, pf.email, pf.phone].map(s => s.trim()).filter(Boolean)[0];
  if (contact) {
    ctx.font = `600 40px ${SANS}`; ctx.fillStyle = p.ink; ctx.textAlign = "center";
    ctx.fillText(contact, W / 2, H - 170); ctx.textAlign = "left";
  }
  watermark(ctx, H, p, L.watermark);
  return toBlob(c);
}
