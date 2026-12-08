import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Brush, Camera, Check, Download, Feather, GraduationCap, ImagePlus, Images, Music, Palette, PenTool, Plus, RotateCcw, Scissors, Shapes, Share2, Smartphone, Sparkles, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero, SectionHeading, usePageTitle } from "@/components/SiteChrome";
import { newId } from "@/lib/utils";
import { loadPortfolio, savePortfolio } from "@/lib/portfolioStore";
import type { PortfolioData, PortfolioLayout, PortfolioLook, PortfolioProject } from "@/lib/portfolioPdf";
import { PF as t } from "@/content/portfolio";

const COLORS = ["#3d1119", "#1f2a44", "#2f4a3a", "#222222", "#e4572e", "#d63d7a", "#6c3fc5", "#2d5bd8"];
const LOOKS: PortfolioLook[] = ["elegant", "bold"];
const ICONS: Record<string, LucideIcon> = { Camera, PenTool, Palette, Sparkles, Feather, Scissors, Music, GraduationCap, Shapes, Brush };
type Topic = typeof t.topics[number];
const topicById = (id: string): Topic => t.topics.find(x => x.id === id) ?? t.topics[t.topics.length - 1];
type Shot = { url: string; blob: Blob; name: string };
const LAYOUTS: PortfolioLayout[] = ["magazine", "gallery", "minimal"];
const PER_PAGE: Record<PortfolioLayout, number> = { magazine: 1, gallery: 2, minimal: 3 };
const MAX_PROJECTS = 12;
const STEPS = t.steps.length;
const NAME_STEP = 1;
const WORKS_STEP = 4;
const STYLE_STEP = 6;

type Saved = { data: PortfolioData; logo: string | null; color: string; layout: PortfolioLayout; look?: PortfolioLook; topic?: string; step?: number };
const emptyData: PortfolioData = { name: "", role: "", bio: "", email: "", phone: "", web: "", location: "", projects: [] };
const newProject = (photo: string | null = null): PortfolioProject => ({ id: newId(), title: "", client: "", year: "", desc: "", photo });

// Reduce una imagen (como mucho `max` px) para que se vea nítida pero ocupe poco
function shrink(file: File, max: number, type: "image/jpeg" | "image/png"): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w0 = img.width || 600, h0 = img.height || 300;
      const scale = Math.min(1, max / Math.max(w0, h0));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w0 * scale);
      canvas.height = Math.round(h0 * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(type, .84));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imagen")); };
    img.src = url;
  });
}

/** La pregunta grande de cada paso: la segunda parte va en cursiva amarilla, como en el resto de la web. */
function Question({ lines, children }: { lines: string[]; children?: ReactNode }) {
  return <div className="pfw-q">
    <h2 id="pfw-question">{lines[0]} <em>{lines[1]}</em></h2>
    {children && <p className="pfw-help">{children}</p>}
  </div>;
}

export default function PortfolioPage() {
  usePageTitle(t.title);
  const reduce = useReducedMotion();
  const [data, setData] = useState<PortfolioData>(emptyData);
  const [logo, setLogo] = useState<string | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [layout, setLayout] = useState<PortfolioLayout>("magazine");
  const [look, setLook] = useState<PortfolioLook>("elegant");
  const [topicId, setTopicId] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  const [shooting, setShooting] = useState<"" | "carousel" | "story">("");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [nameError, setNameError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [making, setMaking] = useState(false);
  const saveTimer = useRef<number>(undefined);
  const stepBox = useRef<HTMLDivElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  // Al abrir, recupera el borrador guardado en este navegador (y el paso donde se quedó)
  useEffect(() => {
    loadPortfolio<Saved>().then(saved => {
      if (saved?.data) {
        setData({ ...emptyData, ...saved.data, projects: Array.isArray(saved.data.projects) ? saved.data.projects : [] });
        setLogo(saved.logo ?? null);
        if (saved.color) setColor(saved.color);
        if (LAYOUTS.includes(saved.layout)) setLayout(saved.layout);
        if (saved.look && LOOKS.includes(saved.look)) setLook(saved.look);
        if (typeof saved.topic === "string") setTopicId(saved.topic);
        if (typeof saved.step === "number" && saved.step >= 0 && saved.step < STEPS) setStep(saved.step);
      }
      setLoaded(true);
    });
  }, []);
  // Guarda medio segundo después de dejar de escribir
  useEffect(() => {
    if (!loaded) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      savePortfolio({ data, logo, color, layout, look, topic: topicId, step } satisfies Saved).then(ok => setSaveFailed(!ok));
    }, 500);
    return () => window.clearTimeout(saveTimer.current);
  }, [data, logo, color, layout, look, topicId, step, loaded]);

  // La vista previa baja (o sube) hasta la hoja que se está rellenando. 0 = portada, 1 = primera hoja de trabajos…
  const [livePage, setLivePage] = useState(0);
  const showPage = (index: number) => {
    setLivePage(index);
    window.setTimeout(() => {
      const box = previewBox.current;
      const all = box?.querySelectorAll<HTMLElement>(".pf-page");
      const target = all?.[Math.min(index, all.length - 1)];
      if (box && target && box.scrollHeight > box.clientHeight) box.scrollTop = Math.max(0, target.offsetTop - 36);
    }, 80);
  };
  const pageOf = (i: number) => 1 + Math.floor(i / PER_PAGE[layout]);
  // Al añadir trabajos nuevos se enseña la hoja del último
  const prevCount = useRef(-1);
  useEffect(() => {
    const n = data.projects.length;
    if (loaded && prevCount.current >= 0 && n > prevCount.current) showPage(pageOf(n - 1));
    if (loaded) prevCount.current = n;
  }, [data.projects.length, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al cambiar el diseño, se enseña cómo quedan los trabajos
  useEffect(() => { if (loaded && step === STYLE_STEP && data.projects.length) showPage(1); }, [layout, look]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al cambiar de paso: el cursor va al primer campo y la vista previa enseña la hoja que toca
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const timer = window.setTimeout(() => {
      stepBox.current?.querySelector<HTMLElement>("input:not([type=file]), textarea, h2")?.focus({ preventScroll: true });
      const works = (step === WORKS_STEP || step === STYLE_STEP) && data.projects.length > 0;
      showPage(works ? 1 : 0);
      // Si la pregunta nueva ha quedado por encima de la pantalla, se sube hasta ella
      const top = stepBox.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) document.getElementById("editor")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof PortfolioData>(key: K, value: PortfolioData[K]) => setData(prev => ({ ...prev, [key]: value }));
  const setProject = (id: string, patch: Partial<PortfolioProject>) => setData(prev => ({ ...prev, projects: prev.projects.map(p => p.id === id ? { ...p, ...patch } : p) }));
  const move = (i: number, d: -1 | 1) => setData(prev => {
    const list = [...prev.projects];
    const j = i + d;
    if (j < 0 || j >= list.length) return prev;
    [list[i], list[j]] = [list[j], list[i]];
    return { ...prev, projects: list };
  });

  const go = (to: number) => {
    if (to > step && step <= NAME_STEP && to > NAME_STEP && !data.name.trim()) {
      if (step !== NAME_STEP) { setDir(1); setStep(NAME_STEP); }
      setNameError(true); return;
    }
    setNameError(false);
    setDir(to > step ? 1 : -1);
    setStep(Math.max(0, Math.min(STEPS - 1, to)));
  };
  // Intro pasa al paso siguiente (en los campos de una línea)
  const enterNext = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") { e.preventDefault(); go(step + 1); } };

  // Varias fotos a la vez: cada una se convierte en un trabajo nuevo
  const addPhotos = async (files: FileList | File[] | null | undefined) => {
    const list = Array.from(files ?? []).filter(f => f.type.startsWith("image/"));
    const room = MAX_PROJECTS - data.projects.length;
    for (const file of list.slice(0, Math.max(0, room))) {
      try {
        const photo = await shrink(file, 1600, "image/jpeg");
        setData(prev => prev.projects.length >= MAX_PROJECTS ? prev : { ...prev, projects: [...prev.projects, newProject(photo)] });
      } catch { alert(t.photoError); }
    }
  };
  const pickPhoto = (id: string, file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    shrink(file, 1600, "image/jpeg").then(photo => setProject(id, { photo })).catch(() => alert(t.photoError));
  };
  const pickLogo = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    shrink(file, 600, "image/png").then(setLogo).catch(() => alert(t.logoError));
  };

  const downloadPdf = async () => {
    setMaking(true);
    try {
      const { downloadPortfolioPdf } = await import("@/lib/portfolioPdf");
      await downloadPortfolioPdf(data, { logo, color, layout, look, labels: { cover: t.coverLabel, works: t.worksLabel, name: t.phName, title: t.phTitle, file: t.fileName } });
    } catch {
      alert(t.pdfError);
    } finally { setMaking(false); }
  };

  const topic = topicById(topicId);
  // Al elegir tema se preparan el estilo, el color y el diseño que mejor le van (luego se pueden cambiar)
  const chooseTopic = (id: string) => {
    const tp = topicById(id);
    setTopicId(id); setLook(tp.look as PortfolioLook); setColor(tp.color); setLayout(tp.layout as PortfolioLayout);
    window.setTimeout(() => go(step + 1), reduce ? 0 : 260);
  };
  // Ideas del paso «A qué te dedicas»: se pueden marcar varias
  const roleParts = data.role.split(" · ").map(x => x.trim()).filter(Boolean);
  const toggleIdea = (idea: string) => set("role", (roleParts.includes(idea) ? roleParts.filter(x => x !== idea) : [...roleParts, idea]).join(" · "));

  // Imágenes para Instagram
  const clearShots = () => setShots(prev => { prev.forEach(x => URL.revokeObjectURL(x.url)); return []; });
  const slug = (data.name.trim() || "portfolio").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "portfolio";
  const makeShots = async (kind: "carousel" | "story") => {
    setShooting(kind);
    try {
      const { makeCarousel, makeStory } = await import("@/lib/portfolioImages");
      const o = { logo, color, look, labels: { cover: t.coverLabel, name: t.phName, title: t.phTitle, watermark: t.igWatermark, contactTitle: t.igContactTitle, storyCta: t.igStoryCta } };
      const blobs = kind === "carousel" ? await makeCarousel(data, o) : [await makeStory(data, o)];
      clearShots();
      setShots(blobs.map((blob, i) => ({ blob, url: URL.createObjectURL(blob), name: kind === "carousel" ? `${slug}-${i + 1}.jpg` : `${slug}-historia.jpg` })));
    } catch {
      alert(t.igError);
    } finally { setShooting(""); }
  };
  const saveShot = (x: Shot) => { const a = document.createElement("a"); a.href = x.url; a.download = x.name; a.click(); };
  const saveAll = async () => { for (const x of shots) { saveShot(x); await new Promise(r => setTimeout(r, 350)); } };
  const files = shots.map(x => new File([x.blob], x.name, { type: "image/jpeg" }));
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare && shots.length > 0 && navigator.canShare({ files });
  const shareShots = async () => { try { await navigator.share({ files }); } catch { /* cancelado */ } };
  useEffect(() => () => { shots.forEach(x => URL.revokeObjectURL(x.url)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    if (!confirm(t.resetConfirm)) return;
    setData(emptyData); setLogo(null); setColor(COLORS[0]); setLayout("magazine"); setLook("elegant"); setTopicId(""); clearShots(); setDir(-1); setStep(0);
  };

  // Vista previa: las mismas páginas que tendrá el PDF
  const contact = [data.email, data.phone, data.web, data.location].filter(s => s.trim());
  const meta = (p: PortfolioProject) => [p.client, p.year].filter(s => s.trim()).join(" · ");
  const per = PER_PAGE[layout];
  const pages: PortfolioProject[][] = [];
  data.projects.forEach((p, i) => { if (i % per === 0) pages.push([]); pages[pages.length - 1].push(p); });
  const full = MAX_PROJECTS - data.projects.length <= 0;

  const stepContent = () => {
    switch (step) {
      case 0: return <>
        <Question lines={t.qTopic}>{t.topicHelp}</Question>
        <div className="pfw-topics" role="group" aria-label={t.qTopic.join(" ")}>
          {t.topics.map(tp => { const Icon = ICONS[tp.icon] ?? Shapes; return <button key={tp.id} type="button" className="pfw-topic" aria-pressed={topicId === tp.id} onClick={() => chooseTopic(tp.id)} style={{ "--tp": tp.color } as React.CSSProperties}>
            <Icon aria-hidden="true" /><span>{tp.label}</span>
          </button>; })}
        </div>
      </>;
      case 1: return <>
        <Question lines={t.qName} />
        <input className="pfw-big" aria-labelledby="pfw-question" value={data.name} maxLength={80} placeholder={t.namePh}
          onChange={e => { set("name", e.target.value); if (e.target.value.trim()) setNameError(false); }} onKeyDown={enterNext}
          aria-invalid={nameError} aria-describedby={nameError ? "pfw-name-error" : undefined} />
        {nameError && <p id="pfw-name-error" className="form-error pfw-error" role="alert">{t.nameError}</p>}
      </>;
      case 2: return <>
        <Question lines={t.qRole} />
        <input className="pfw-big" aria-labelledby="pfw-question" value={data.role} maxLength={80} placeholder={topic.rolePh} onChange={e => set("role", e.target.value)} onKeyDown={enterNext} />
        <p className="pfw-label">{t.roleIdeasLabel}</p>
        <div className="pfw-chips">{topic.ideas.map(r => <button key={r} type="button" className="choice-btn" aria-pressed={roleParts.includes(r)} onClick={() => toggleIdea(r)}>{r}</button>)}</div>
      </>;
      case 3: return <>
        <Question lines={t.qBio}>{t.bioHelp}</Question>
        <textarea className="pfw-big pfw-area" aria-labelledby="pfw-question" rows={4} value={data.bio} maxLength={500} placeholder={topic.bioPh} onChange={e => set("bio", e.target.value)} />
      </>;
      case 4: return <>
        <Question lines={t.qWorks}>{t.projectsNote}</Question>
        {!full && <label className={`pfw-drop${dragging ? " is-over" : ""}`}
          onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); addPhotos(e.dataTransfer.files); }}>
          <ImagePlus aria-hidden="true" />
          <strong>{t.dropTitle}</strong>
          <span>{t.dropNote}</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={e => { addPhotos(e.target.files); e.target.value = ""; }} />
        </label>}
        <AnimatePresence initial={false}>{data.projects.map((p, i) => <motion.div key={p.id} layout={!reduce} className="pfw-work"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={{ duration: .35 }}
          onFocusCapture={() => { if (livePage !== pageOf(i)) showPage(pageOf(i)); }}>
          <div className="pfw-work-row">
            <label className="pfw-thumb" title={p.photo ? t.changePhoto : t.addPhoto}>
              {p.photo ? <img src={p.photo} alt="" /> : <ImagePlus aria-hidden="true" />}
              <span className="sr-only">{p.photo ? t.changePhoto : t.addPhoto}: {t.project(i + 1)}</span>
              <input type="file" accept="image/*" className="sr-only" onChange={e => { pickPhoto(p.id, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <input className="pfw-work-title" value={p.title} maxLength={80} placeholder={`${t.project(i + 1)} · ${i === 0 ? topic.workPh : t.pTitlePh}`} aria-label={`${t.pTitlePh} (${t.project(i + 1)})`} onChange={e => setProject(p.id, { title: e.target.value })} />
            <div className="pfw-work-tools">
              <button type="button" className="icon-button" aria-label={`${t.moveUp}: ${t.project(i + 1)}`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
              <button type="button" className="icon-button" aria-label={`${t.moveDown}: ${t.project(i + 1)}`} disabled={i === data.projects.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
              <button type="button" className="icon-button" aria-label={`${t.removeProject}: ${t.project(i + 1)}`} onClick={() => set("projects", data.projects.filter(x => x.id !== p.id))}><X /></button>
            </div>
          </div>
          <button type="button" className="pfw-more" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? t.less : t.more}{meta(p) && open !== p.id ? ` · ${meta(p)}` : ""}</button>
          <AnimatePresence initial={false}>{open === p.id && <motion.div className="pfw-work-more" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
            <div className="builder-two">
              <div className="form-row"><label htmlFor={`pf-c-${p.id}`}>{t.pClient}</label><input id={`pf-c-${p.id}`} value={p.client} maxLength={80} placeholder={topic.clientPh} onChange={e => setProject(p.id, { client: e.target.value })} /></div>
              <div className="form-row"><label htmlFor={`pf-y-${p.id}`}>{t.pYear}</label><input id={`pf-y-${p.id}`} value={p.year} maxLength={20} placeholder={t.pYearPh} onChange={e => setProject(p.id, { year: e.target.value })} /></div>
            </div>
            <div className="form-row"><label htmlFor={`pf-d-${p.id}`}>{t.pDesc}</label><textarea id={`pf-d-${p.id}`} rows={3} value={p.desc} maxLength={400} placeholder={topic.descPh} onChange={e => setProject(p.id, { desc: e.target.value })} /></div>
          </motion.div>}</AnimatePresence>
        </motion.div>)}</AnimatePresence>
        {full ? <p className="form-note">{t.maxProjects}</p>
          : <Button variant="text" onClick={() => { const p = newProject(); set("projects", [...data.projects, p]); setOpen(p.id); }}><Plus /> {t.addNoPhoto}</Button>}
      </>;
      case 5: return <>
        <Question lines={t.qContact}>{t.contactHelp}</Question>
        <div className="pfw-fields">
          {([["email", t.email, t.emailPh, "email"], ["phone", t.phone, t.phonePh, "tel"], ["web", t.web, t.webPh, "text"], ["location", t.location, t.locationPh, "text"]] as const).map(([key, label, ph, type]) =>
            <div className="form-row" key={key}><label htmlFor={`pf-${key}`}>{label}</label>
              <input id={`pf-${key}`} type={type} value={data[key]} maxLength={120} placeholder={ph} onChange={e => set(key, e.target.value)} onKeyDown={key === "location" ? enterNext : undefined} /></div>)}
        </div>
      </>;
      case 6: return <>
        <Question lines={t.qStyle} />
        <p className="pfw-label">{t.optLook}</p>
        <div className="pfw-looks" role="group" aria-label={t.optLook}>
          {LOOKS.map(o => <button key={o} type="button" className="pfw-look" data-look={o} aria-pressed={look === o} onClick={() => setLook(o)} style={{ "--pf-accent": color } as React.CSSProperties}>
            <span className="pfw-look-demo" aria-hidden="true"><b>Aa</b></span>
            <strong>{t.looks[o]}</strong><small>{t.looksNote[o]}</small>
          </button>)}
        </div>
        <p className="pfw-label">{t.optLayout}</p>
        <div className="pfw-layouts" role="group" aria-label={t.optLayout}>
          {LAYOUTS.map(o => <button key={o} type="button" className="pfw-layout" aria-pressed={layout === o} onClick={() => setLayout(o)}>
            <span className={`pfw-mini pfw-mini-${o}`} aria-hidden="true"><i /><i /><i /></span>
            <strong>{t.layouts[o]}</strong><small>{t.layoutsNote[o]}</small>
          </button>)}
        </div>
        <p className="pfw-label">{t.colorGroup}</p>
        <div className="color-picker" role="group" aria-label={t.colorGroup}>
          {COLORS.map(c => <button key={c} type="button" className="color-dot" style={{ background: c }} aria-label={t.color(c)} aria-pressed={color === c} onClick={() => setColor(c)} />)}
          <label className="color-custom">{t.otherColor}<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label>
        </div>
        <p className="pfw-label">{t.logoLabel}</p>
        <div className="photo-picker">
          <div className="thumb logo-thumb">{logo ? <img src={logo} alt={t.yourLogo} /> : "—"}</div>
          <Button variant="outlineLuxury" asChild><label htmlFor="pf-logo">{t.uploadLogo}</label></Button>
          <input id="pf-logo" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={e => { pickLogo(e.target.files?.[0]); e.target.value = ""; }} />
          {logo && <Button variant="text" onClick={() => setLogo(null)}>{t.remove}</Button>}
        </div>
      </>;
      default: return <>
        <Question lines={t.qDone}>{data.projects.length ? t.doneSummary(data.projects.length, pages.length) : t.doneNoWorks}</Question>
        <div className="pfw-out">
          <div className="pfw-out-head"><Images aria-hidden="true" /><div><strong>{t.igTitle}</strong><p className="form-note">{t.igNote}</p></div></div>
          <div className="hero-actions pfw-done">
            <Button variant="luxury" size="lg" onClick={() => makeShots("carousel")} disabled={!!shooting}><Images /> {shooting === "carousel" ? t.igMaking : t.igCarousel}</Button>
            <Button variant="outlineLuxury" size="lg" onClick={() => makeShots("story")} disabled={!!shooting}><Smartphone /> {shooting === "story" ? t.igMaking : t.igStory}</Button>
          </div>
          {!!shots.length && <div className="pfw-shots">
            <p className="form-note" role="status">{t.igReady(shots.length)}</p>
            <div className="pfw-shots-row">{shots.map((x, i) => <button key={x.url} type="button" className="pfw-shot" onClick={() => saveShot(x)} aria-label={`${t.igSave}: ${t.igSlide(i + 1)}`}>
              <img src={x.url} alt="" /><span><Download size={12} /> {t.igSave}</span></button>)}</div>
            <div className="pfw-shots-actions">
              {canShare && <Button variant="luxury" onClick={shareShots}><Share2 /> {t.igShare}</Button>}
              {shots.length > 1 && <Button variant="outlineLuxury" onClick={saveAll}><Download /> {t.igSaveAll}</Button>}
            </div>
          </div>}
        </div>
        <div className="pfw-out">
          <div className="pfw-out-head"><Download aria-hidden="true" /><div><strong>{t.pdfTitle}</strong><p className="form-note">{t.pdfNote}</p></div></div>
          <div className="hero-actions pfw-done">
            <Button variant="outlineLuxury" size="lg" onClick={downloadPdf} disabled={making} data-cursor="PDF"><Download /> {making ? t.making : t.download}</Button>
          </div>
          <p className="form-note">{t.downloadNote}</p>
        </div>
        <Button variant="text" onClick={reset}><RotateCcw /> {t.reset}</Button>
        <p className="form-note">{t.cvLink} <Link to="/crear-cv/">{t.cvLinkCta}</Link></p>
      </>;
    }
  };

  const optional = step >= 2 && step <= 6;
  const slide = reduce ? {} : { x: dir * 40 };

  return <main>
    <PageHero eyebrow={t.eyebrow} lines={t.lines} subtitle={t.subtitle} bottomHref="#editor" />

    <section id="editor" className="section-pad"><div className="section-wrap">
      <SectionHeading label={t.label} />
      <div className="builder pfw">
        <div className="pfw-side">
          <nav className="pfw-steps" aria-label={t.stepOf(step + 1, STEPS)}>
            <div className="pfw-bar" aria-hidden="true"><motion.i animate={{ width: `${((step + 1) / STEPS) * 100}%` }} transition={{ duration: reduce ? 0 : .5, ease: [.22, 1, .36, 1] }} /></div>
            <ol>{t.steps.map((name, i) => <li key={name}>
              <button type="button" aria-current={i === step ? "step" : undefined} className={i < step ? "is-done" : undefined} onClick={() => go(i)}>
                <span>{i < step ? <Check size={11} /> : i + 1}</span>{name}
              </button></li>)}</ol>
          </nav>

          <div className="pfw-stage" ref={stepBox}>
            <p className="eyebrow pfw-count">{t.stepOf(step + 1, STEPS)}</p>
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div key={step} className="pfw-step" initial={{ opacity: 0, ...slide }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, ...(reduce ? {} : { x: dir * -40 }) }} transition={{ duration: reduce ? 0 : .3, ease: [.22, 1, .36, 1] }}>
                {stepContent()}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="pfw-nav">
            {step > 0 ? <Button variant="text" onClick={() => go(step - 1)}><ArrowLeft /> {t.back}</Button> : <span />}
            {step < STEPS - 1 && <div className="pfw-nav-right">
              {optional && <button type="button" className="pfw-skip" onClick={() => go(step + 1)}>{t.skip}</button>}
              <Button variant="luxury" size="lg" onClick={() => go(step + 1)}>{t.next} <ArrowRight /></Button>
            </div>}
          </div>
          {saveFailed && <p className="form-note form-error" role="status">{t.saveError}</p>}
        </div>

        {/* data-lenis-prevent: la rueda del ratón mueve las hojas, no la página entera */}
        <div className="builder-preview-wrap" ref={previewBox} data-lenis-prevent tabIndex={0} role="region" aria-label={t.preview}>
          <span className="eyebrow" style={{ display: "block", marginBottom: 16 }}>{t.preview}</span>
          <div className="pf-pages" data-look={look} aria-label={t.previewLabel} style={{ "--pf-accent": color } as React.CSSProperties}>
            <article className={`pf-page pf-cover${livePage === 0 && step >= 1 && step <= 5 ? " is-live" : ""}`}>
              <div className="pf-cover-top">
                {logo ? <img className="pf-logo" src={logo} alt="" /> : <span />}
                <span className="pf-kicker">{t.coverLabel}<small>{new Date().getFullYear()}</small></span>
              </div>
              <div className="pf-cover-main">
                <h2>{data.name || <span className="placeholder">{t.phName}</span>}</h2>
                <p className="pf-role">{data.role || <span className="placeholder">{t.phRole}</span>}</p>
                <i className="pf-rule" />
                <p className="pf-bio">{data.bio || <span className="placeholder">{t.phBio}</span>}</p>
              </div>
              {!!contact.length && <div className="pf-contact">{contact.map(c => <span key={c}>{c}</span>)}</div>}
            </article>
            {pages.length === 0 && <article className={`pf-page pf-empty${step === WORKS_STEP ? " is-live" : ""}`}><p className="placeholder">{t.phProjects}</p></article>}
            <AnimatePresence initial={false}>{pages.map((group, pi) => <motion.article key={group[0].id} className={`pf-page${(step === WORKS_STEP || step === STYLE_STEP) && livePage === pi + 1 ? " is-live" : ""}`} data-layout={layout}
              initial={reduce ? false : { opacity: 0, y: 24, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .45, ease: [.22, 1, .36, 1] }}>
              {layout === "minimal" && pi === 0 && <span className="pf-kicker">{t.worksLabel}</span>}
              {group.map((p, k) => {
                const i = pi * per + k;
                return <div className="pf-item" key={p.id}>
                  {p.photo && <img className="pf-photo" src={p.photo} alt="" />}
                  <div className="pf-text">
                    <span className="pf-num">{String(i + 1).padStart(2, "0")}</span>
                    <div>
                      <h3>{p.title || t.phTitle}</h3>
                      {meta(p) && <p className="pf-meta">{meta(p)}</p>}
                      {p.desc && <p className="pf-desc">{p.desc}</p>}
                    </div>
                  </div>
                </div>;
              })}
              <footer className="pf-foot"><span>{(data.name || t.phName).toUpperCase()}</span><span>{String(pi + 2).padStart(2, "0")}</span></footer>
            </motion.article>)}</AnimatePresence>
          </div>
        </div>
      </div>
    </div></section>

    <section className="faq-section section-pad" aria-labelledby="pf-faq"><div className="section-wrap">
      <SectionHeading label={t.faqLabel} />
      <div className="faq-grid">
        <div className="faq-intro"><h2 id="pf-faq">{t.faqTitle[0]}<br /><em>{t.faqTitle[1]}</em></h2><p className="tool-bridge"><Link to="/#precios">¿Tienes un negocio? Mira las webs desde 390 € →</Link></p></div>
        <div className="faq-list">{t.faq.map(item => <details className="faq-item" key={item.q}>
          <summary><span>{item.q}</span><span className="faq-plus" aria-hidden="true"><Plus /></span></summary>
          <p>{item.a}</p>
        </details>)}</div>
      </div>
    </div></section>
  </main>;
}
