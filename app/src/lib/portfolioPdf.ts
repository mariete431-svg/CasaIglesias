// Crea el PDF del portfolio directamente en el navegador (sin enviar nada a ningún sitio).
// Se descarga aparte, solo al pulsar el botón, porque la librería pesa.
import { jsPDF } from "jspdf";

export type PortfolioLayout = "magazine" | "gallery" | "minimal";
export type PortfolioLook = "elegant" | "bold";
export type PortfolioProject = { id: string; title: string; client: string; year: string; desc: string; photo: string | null };
export type PortfolioData = {
  name: string; role: string; bio: string; email: string; phone: string; web: string; location: string;
  projects: PortfolioProject[];
};
export type PortfolioLabels = { cover: string; works: string; name: string; title: string; file: string };

type RGB = [number, number, number];
const hexToRgb = (hex: string): RGB => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [61, 17, 25];
};

// Recorta la foto al tamaño del hueco (como "cubrir") para que no salga estirada
async function cropCover(src: string, aspect: number): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  let cw = img.naturalWidth, ch = cw / aspect;
  if (ch > img.naturalHeight) { ch = img.naturalHeight; cw = ch * aspect; }
  const sx = (img.naturalWidth - cw) / 2, sy = (img.naturalHeight - ch) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(Math.min(1600, cw));
  canvas.height = Math.round(canvas.width / aspect);
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.drawImage(img, sx, sy, cw, ch, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", .86);
}

async function logoSize(src: string, maxW: number, maxH: number) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const s = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  return { w: img.naturalWidth * s, h: img.naturalHeight * s };
}

export async function downloadPortfolioPdf(pf: PortfolioData, opts: { logo: string | null; color: string; layout: PortfolioLayout; look?: PortfolioLook; labels: PortfolioLabels }) {
  const L = opts.labels;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 18, CW = W - M * 2;
  const accent = hexToRgb(opts.color);
  const ink: RGB = [40, 28, 30];
  const muted: RGB = [120, 100, 104];
  const name = pf.name.trim() || L.name;
  // «Atrevido»: portada a todo color y títulos en letra gruesa; «Elegante»: fondo blanco y letra con adornos
  const bold = opts.look === "bold";
  const TF = bold ? { font: "helvetica", style: "bold" } : { font: "times", style: "normal" };
  const white: RGB = [255, 255, 255];
  const soft: RGB = [245, 236, 236];
  const contact = [pf.email, pf.phone, pf.web, pf.location].map(s => s.trim()).filter(Boolean);

  const text = (value: string, x: number, y: number, o: { size: number; font?: string; style?: string; color?: RGB; maxW?: number; align?: "left" | "right" | "center"; maxLines?: number; line?: number }) => {
    doc.setFont(o.font ?? "helvetica", o.style ?? "normal");
    doc.setFontSize(o.size);
    doc.setTextColor(...(o.color ?? ink));
    let lines: string[] = o.maxW ? doc.splitTextToSize(value, o.maxW) : [value];
    if (o.maxLines && lines.length > o.maxLines) {
      lines = lines.slice(0, o.maxLines);
      lines[lines.length - 1] = lines[lines.length - 1].replace(/\s*\S*$/, "") + "…";
    }
    const lh = o.size * .3528 * (o.line ?? 1.45);
    lines.forEach((ln, i) => doc.text(ln, x, y + i * lh, { align: o.align ?? "left" }));
    return y + lines.length * lh;
  };

  // Pie de cada página: nombre a la izquierda, número a la derecha
  let pageNo = 1;
  const footer = () => {
    doc.setDrawColor(...accent); doc.setLineWidth(.2);
    doc.line(M, H - 14, W - M, H - 14);
    text(name.toUpperCase(), M, H - 9, { size: 7, color: muted });
    text(String(pageNo).padStart(2, "0"), W - M, H - 9, { size: 7, color: muted, align: "right" });
  };
  const newPage = () => {
    doc.addPage(); pageNo++; footer();
    if (bold) { doc.setFillColor(...accent); doc.rect(0, 0, W, 6, "F"); }
  };

  // ---------- Portada ----------
  doc.setFillColor(...accent);
  doc.rect(0, 0, W, bold ? H : 6, "F");
  const coverInk: RGB = bold ? white : ink;
  const coverMuted: RGB = bold ? soft : muted;
  let y = 30;
  if (opts.logo) {
    try {
      const s = await logoSize(opts.logo, 50, 24);
      doc.addImage(opts.logo, "PNG", M, y, s.w, s.h);
    } catch { /* logo ilegible: se sigue sin él */ }
  }
  text(L.cover, W - M, y + 4, { size: 8, color: bold ? white : accent, align: "right", style: "bold" });
  text(String(new Date().getFullYear()), W - M, y + 9, { size: 8, color: coverMuted, align: "right" });

  y = 120;
  y = text(bold ? name.toUpperCase() : name, M, y, { size: bold ? 46 : 44, ...TF, color: coverInk, maxW: CW, line: 1.05 });
  y += 4;
  if (pf.role.trim()) y = text(pf.role.trim(), M, y, { size: 14, color: coverMuted, maxW: CW });
  y += 8;
  doc.setDrawColor(...(bold ? white : accent)); doc.setLineWidth(.6);
  doc.line(M, y, M + 30, y);
  y += 12;
  if (pf.bio.trim()) text(pf.bio.trim(), M, y, { size: 11, color: coverInk, maxW: CW * .78, line: 1.6, maxLines: 10 });

  // Contacto abajo
  let cy = H - 30 - (contact.length - 1) * 5;
  contact.forEach(c => { text(c, M, cy, { size: 9.5, color: coverInk }); cy += 5; });

  // ---------- Trabajos ----------
  const projects = pf.projects;
  const meta = (p: PortfolioProject) => [p.client, p.year].map(s => s.trim()).filter(Boolean).join(" · ");
  const num = (i: number) => String(i + 1).padStart(2, "0");

  const drawPhoto = async (p: PortfolioProject, x: number, yy: number, w: number, h: number) => {
    if (!p.photo) return false;
    try {
      doc.addImage(await cropCover(p.photo, w / h), "JPEG", x, yy, w, h);
      return true;
    } catch { return false; }
  };

  if (opts.layout === "magazine") {
    for (const [i, p] of projects.entries()) {
      newPage();
      let yy = M + 4;
      if (await drawPhoto(p, M, yy, CW, 165)) yy += 165 + 12;
      else yy += 20;
      text(num(i), M, yy, { size: 9, color: accent, style: "bold" });
      yy = text(p.title.trim() || L.title, M + 12, yy + 1, { size: 26, ...TF, maxW: CW - 12, line: 1.1 });
      if (meta(p)) yy = text(meta(p), M + 12, yy + 1, { size: 9.5, color: muted, maxW: CW - 12 });
      if (p.desc.trim()) text(p.desc.trim(), M + 12, yy + 6, { size: 10.5, maxW: CW * .8, line: 1.6, maxLines: 8 });
    }
  } else if (opts.layout === "gallery") {
    for (const [i, p] of projects.entries()) {
      if (i % 2 === 0) newPage();
      let yy = i % 2 === 0 ? M + 2 : M + 2 + 132;
      if (await drawPhoto(p, M, yy, CW, 88)) yy += 88 + 8;
      else yy += 6;
      text(num(i), M, yy, { size: 8, color: accent, style: "bold" });
      yy = text(p.title.trim() || L.title, M + 10, yy + .5, { size: 17, ...TF, maxW: CW * .55, line: 1.1, maxLines: 2 });
      if (meta(p)) text(meta(p), W - M, yy - 6, { size: 8.5, color: muted, align: "right" });
      if (p.desc.trim()) text(p.desc.trim(), M + 10, yy + 3, { size: 9.5, maxW: CW - 10, line: 1.5, maxLines: 3 });
    }
  } else {
    for (const [i, p] of projects.entries()) {
      if (i % 3 === 0) {
        newPage();
        if (i === 0) text(L.works, M, M + 2, { size: 8, color: accent, style: "bold" });
      }
      const top = M + 12 + (i % 3) * 82;
      const hasPhoto = await drawPhoto(p, M, top, 74, 66);
      const x = hasPhoto ? M + 74 + 10 : M;
      const tw = W - M - x;
      text(num(i), x, top + 4, { size: 8, color: accent, style: "bold" });
      let yy = text(p.title.trim() || L.title, x, top + 13, { size: 18, ...TF, maxW: tw, line: 1.1, maxLines: 2 });
      if (meta(p)) yy = text(meta(p), x, yy + 1, { size: 8.5, color: muted, maxW: tw });
      if (p.desc.trim()) text(p.desc.trim(), x, yy + 5, { size: 9.5, maxW: tw, line: 1.5, maxLines: 6 });
      if (i % 3 !== 2 && i !== projects.length - 1) {
        doc.setDrawColor(225, 215, 215); doc.setLineWidth(.2);
        doc.line(M, top + 74, W - M, top + 74);
      }
    }
  }

  const file = (pf.name.trim() || L.file).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
  doc.save(`${L.file}-${file || "mio"}.pdf`);
}
