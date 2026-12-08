import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Download, RotateCcw } from "lucide-react";
import { z } from "zod";
import { dayKey, downloadCalendarEvent, formatTime, ZONE } from "@/lib/appointments";
import { bookingClient } from "@/lib/supabase";
import { loadSupabase } from "@/lib/asset";
import { LOCALES, useLang, useLocalize, useT } from "@/i18n";

// Reserva en forma de charla con Mario + ficha que se rellena sola (idea 4, 8/12/2026).
// Usa las mismas funciones de la base de datos que el calendario de antes (Booking.tsx).

const TYPES = ["primera", "presupuesto", "seguimiento"] as const;
type MeetingType = typeof TYPES[number];
type Stage = "type" | "business" | "sector" | "service" | "day" | "hour" | "name" | "email" | "phone" | "confirm" | "sending" | "done";
type Msg = { id: number; from: "m" | "c"; text: string };
const TEXT_STAGES: Stage[] = ["business", "sector", "name", "email", "phone"];
const MAX: Partial<Record<Stage, number>> = { business: 120, sector: 300, name: 80, email: 120, phone: 30 };
const PAGE = 6; // días que se enseñan cada vez

export function BookingChat() {
  const tr = useT();
  const t = tr.booking;
  const c = t.chat;
  const tb = tr.brief;
  const lang = useLang();
  const locale = LOCALES[lang];
  const local = useLocalize();
  const service = tb.blocks.flatMap(b => b.questions).find(q => q.id === "servicio");

  const shortDay = (key: string) => new Intl.DateTimeFormat(locale, { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" }).format(new Date(`${key}T12:00:00Z`));
  const longDay = (key: string) => new Intl.DateTimeFormat(locale, { timeZone: ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(`${key}T12:00:00Z`));
  const fTime = (iso: string) => formatTime(iso, locale);

  const nextId = useRef(1);
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, from: "m", text: c.hi }]);
  const [stage, setStage] = useState<Stage>("type");
  const [type, setType] = useState<MeetingType | null>(null);
  const [business, setBusiness] = useState("");
  const [sector, setSector] = useState("");
  const [need, setNeed] = useState("");
  const [day, setDay] = useState("");
  const [slot, setSlot] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [error, setError] = useState("");
  const [briefFailed, setBriefFailed] = useState(false);

  const [days, setDays] = useState<string[] | null>(null);
  const [daysError, setDaysError] = useState(false);
  const [shownDays, setShownDays] = useState(PAGE);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState(false);
  const [reload, setReload] = useState(0);

  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  const say = (...texts: string[]) => setMsgs(prev => [...prev, ...texts.map(text => ({ id: nextId.current++, from: "m" as const, text }))]);
  const answer = (text: string) => setMsgs(prev => [...prev, { id: nextId.current++, from: "c", text }]);

  // Días libres de las próximas 6 semanas (la base de datos admite hasta 62 días)
  useEffect(() => {
    let active = true;
    const today = new Date();
    const to = new Date(today.getTime() + 42 * 864e5);
    setDays(null); setDaysError(false);
    bookingClient.rpc("get_available_days", { p_from: dayKey(today), p_to: dayKey(to) }).then(({ data, error }) => {
      if (!active) return;
      if (error) { setDaysError(true); setDays([]); }
      else setDays(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, [reload]);

  // Horas del día elegido
  useEffect(() => {
    if (!day) return;
    let active = true;
    setSlots(null); setSlotsError(false);
    bookingClient.rpc("get_available_slots", { p_day: day }).then(({ data, error }) => {
      if (!active) return;
      if (error) { setSlotsError(true); setSlots([]); }
      else setSlots(Array.isArray(data) ? data.map((item: { starts_at: string }) => item.starts_at) : []);
    });
    return () => { active = false; };
  }, [day, reload]);

  // La charla baja sola (solo dentro de su caja, la página no se mueve)
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: touched.current ? "smooth" : "auto" });
  }, [msgs, stage, days, slots, shownDays]);

  // Al llegar a una pregunta de escribir, el cursor va al campo (no al cargar la página)
  useEffect(() => {
    if (touched.current && TEXT_STAGES.includes(stage)) field.current?.focus();
  }, [stage]);

  const go = (next: Stage, ...texts: string[]) => { touched.current = true; setInputError(""); setInput(""); if (texts.length) say(...texts); setStage(next); };

  const pickType = (id: MeetingType) => {
    setType(id); answer(t.types[id]?.[0] ?? id);
    if (id === "seguimiento") go("day", c.slotsIntro);
    else go("business", c.askBusiness);
  };
  const pickService = (option: string) => { setNeed(option); answer(option); go("day", c.slotsIntro); };
  // A qué se dedica y qué necesita se pueden dejar para la reunión: así se reserva antes
  const skipSector = () => { setSector(""); answer(c.skipLater); go("service", c.askService); };
  const skipService = () => { setNeed(""); answer(c.skipLater); go("day", c.slotsIntro); };
  const pickDay = (key: string) => { setDay(key); setSlot(""); answer(longDay(key)); go("hour", c.pickHour(longDay(key))); };
  const pickSlot = (iso: string) => { setSlot(iso); answer(fTime(iso)); go(name ? "confirm" : "name", name ? c.ready : c.askName); };
  const otherDay = () => { setDay(""); setSlot(""); answer(c.otherDay); go("day", c.slotsIntro); };

  const emailOk = z.string().email();
  const submitText = (event: React.FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (stage === "business") {
      if (!value) return setInputError(tr.brief.errBusiness);
      setBusiness(value); answer(value); go("sector", c.askSector(value));
    } else if (stage === "sector") {
      if (!value) return setInputError(t.needSector);
      setSector(value); answer(value); go("service", c.askService);
    } else if (stage === "name") {
      if (value.length < 2) return setInputError(t.v.name);
      setName(value); answer(value); go("email", c.askEmail(value.split(" ")[0] ?? value));
    } else if (stage === "email") {
      if (!emailOk.safeParse(value).success) return setInputError(t.v.email);
      setEmail(value); answer(value); go("phone", c.askPhone);
    } else if (stage === "phone") {
      if (!value) return skipPhone();
      setPhone(value); answer(value); go("confirm", c.ready);
    }
  };
  const skipPhone = () => { setPhone(""); answer(c.skipPhone); go("confirm", c.ready); };

  const typeLabel = type ? t.types[type]?.[0] ?? "" : "";
  const withProject = type !== null && type !== "seguimiento";

  const book = async () => {
    if (!consent) { setError(t.v.consent); return; }
    if (!slot || stage === "sending") return;
    setError("");
    if (trap) { setStage("done"); say(c.done(longDay(day), fTime(slot))); return; }
    setStage("sending");
    const { error: rpcError } = await bookingClient.rpc("book_appointment", {
      p_name: name, p_email: email, p_phone: phone || null, p_topic: need || null,
      p_starts_at: slot, p_type: type ?? "primera", p_lang: lang,
    });
    if (rpcError) {
      const m = rpcError.message;
      if (m.includes("slot_unavailable")) {
        setSlot(""); setReload(v => v + 1); setStage("hour"); say(t.taken, c.pickHour(longDay(day)));
      } else {
        setStage("confirm");
        setError(m.includes("too_many") ? t.tooMany : m.includes("busy") ? t.busy : m.includes("invalid_input") || rpcError.code === "23514" ? t.invalid : t.failed);
      }
      return;
    }
    // Las respuestas van a «briefs», como las del cuestionario
    if (withProject) {
      const { publicClient } = await loadSupabase();
      const answers: Record<string, string> = { sector, servicio: need, reunion: `${typeLabel} · ${longDay(day)} · ${fTime(slot)}` };
      if (phone) answers.telefono = phone;
      const { error: briefError } = await publicClient.from("briefs").insert({ name: name.slice(0, 80), email: email.slice(0, 120), business: business.slice(0, 120), answers, lang });
      setBriefFailed(!!briefError);
    }
    setStage("done");
    say(c.done(longDay(day), fTime(slot)));
  };

  const restart = () => {
    setMsgs([{ id: nextId.current++, from: "m", text: c.hi }]);
    setType(null); setBusiness(""); setSector(""); setNeed(""); setDay(""); setSlot("");
    setName(""); setEmail(""); setPhone(""); setConsent(false); setTrap(""); setError(""); setBriefFailed(false);
    setShownDays(PAGE); setReload(v => v + 1); go("type");
  };

  const isText = TEXT_STAGES.includes(stage);
  const placeholder = stage === "sector" ? c.sectorPh : stage === "email" ? t.emailPh : stage === "phone" ? "+34" : stage === "name" ? t.namePh : c.placeholder;
  const visibleDays = (days ?? []).slice(0, shownDays);

  const rows: [string, string, boolean][] = [
    [c.fType, typeLabel, true],
    [c.fBusiness, business, withProject || type === null],
    [c.fNeed, need, withProject || type === null],
    [c.fWhen, day && slot ? `${shortDay(day)} · ${fTime(slot)}` : day ? shortDay(day) : "", true],
    [c.fName, name, true],
  ];

  return <div className="ci-chatbook">
    <aside className="ci-ficha" aria-label={c.ficha}>
      <h3><span>{c.ficha}</span><em>Casa Iglesias</em></h3>
      <dl>{rows.filter(r => r[2]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? "" : "is-empty"}>{value || "—"}</dd></div>)}</dl>
      <div className="ci-ficha-cut" aria-hidden="true" />
      <div className="ci-ficha-foot">
        <p>{c.fichaNote}</p>
        <span className="ci-ficha-seal" aria-hidden="true">CI</span>
      </div>
      {stage !== "type" && stage !== "done" && <button type="button" className="ci-ficha-restart" onClick={restart}><RotateCcw /> {c.restart}</button>}
    </aside>

    <div className="ci-chat">
      <div className="ci-chat-head">
        <span className="ci-chat-avatar" aria-hidden="true">CI</span>
        <div><strong>Mario · Casa Iglesias</strong><small>{c.status}</small></div>
      </div>

      <div ref={box} className="ci-chat-msgs" role="log" aria-live="polite" aria-label={c.chatLabel}>
        {msgs.map(m => <p key={m.id} className={`ci-bubble is-${m.from}`}>{m.text}</p>)}

        {stage === "type" && <div className="ci-chat-chips">
          {TYPES.map(id => <button key={id} type="button" onClick={() => pickType(id)}>{t.types[id]?.[0]}<small>{t.types[id]?.[1]}</small></button>)}
        </div>}

        {stage === "service" && service?.options && <div className="ci-chat-chips">
          {service.options.map(o => <button key={o} type="button" onClick={() => pickService(o)}>{o}</button>)}
          <button type="button" className="is-quiet" onClick={skipService}>{c.skipLater}</button>
        </div>}

        {stage === "day" && (days === null
          ? <p className="ci-bubble is-m is-typing" aria-label={t.checking}><i /><i /><i /></p>
          : daysError ? <div className="ci-chat-chips"><p className="ci-chat-note">{t.daysError}</p><button type="button" onClick={() => setReload(v => v + 1)}>{t.retry}</button></div>
          : days.length === 0 ? <p className="ci-bubble is-m">{c.noDays}</p>
          : <div className="ci-chat-chips">
              {visibleDays.map(key => <button key={key} type="button" onClick={() => pickDay(key)}>{shortDay(key)}</button>)}
              {days.length > shownDays && <button type="button" className="is-quiet" onClick={() => { touched.current = true; setShownDays(n => n + PAGE); }}>{c.moreDays}</button>}
            </div>)}

        {stage === "hour" && (slots === null
          ? <p className="ci-bubble is-m is-typing" aria-label={t.checking}><i /><i /><i /></p>
          : <div className="ci-chat-chips">
              {slotsError && <p className="ci-chat-note">{t.slotsError}</p>}
              {!slotsError && slots.length === 0 && <p className="ci-chat-note">{t.noSlots}</p>}
              {slots.map(iso => <button key={iso} type="button" onClick={() => pickSlot(iso)}>{fTime(iso)}</button>)}
              <button type="button" className="is-quiet" onClick={otherDay}>{c.otherDay}</button>
            </div>)}

        {stage === "sector" && <div className="ci-chat-chips"><button type="button" className="is-quiet" onClick={skipSector}>{c.skipLater}</button></div>}

        {stage === "phone" && <div className="ci-chat-chips"><button type="button" className="is-quiet" onClick={skipPhone}>{c.skipPhone}</button></div>}

        {(stage === "confirm" || stage === "sending") && <div className="ci-chat-confirm">
          <div className="hp-field" aria-hidden="true"><label htmlFor="chat-website">{tr.reviews.trap}</label><input id="chat-website" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></div>
          <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setError(""); }} aria-required="true" /><span>{t.consent}<Link to={local("/privacidad")} target="_blank" rel="noopener">{t.privacyLink}<span className="sr-only">{t.newTab}</span></Link>.</span></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="button" className="ci-chat-cta" onClick={book} disabled={stage === "sending"}>{stage === "sending" ? t.confirming : t.confirmMeeting}</button>
        </div>}

        {stage === "done" && <div className="ci-chat-done">
          <strong>✓ {t.step4}</strong>
          <small>{typeLabel} · {longDay(day)} · {fTime(slot)} · {t.canaryTime}</small>
          {briefFailed && <small className="form-error"><Link to={local("/cuestionario")}>{t.briefFailed}</Link></small>}
          <div>
            <button type="button" onClick={() => downloadCalendarEvent(slot, { summary: t.icsSummary(typeLabel), description: t.icsDescription, alarm: t.icsAlarm })}><Download /> {t.addCalendar}</button>
            <button type="button" className="is-quiet" onClick={restart}>{t.another}</button>
          </div>
        </div>}
      </div>

      <form className="ci-chat-input" onSubmit={submitText} noValidate>
        {inputError && <small className="form-error" role="alert">{inputError}</small>}
        <div>
          <input ref={field} value={input} disabled={!isText} maxLength={MAX[stage] ?? 120}
            type={stage === "email" ? "email" : stage === "phone" ? "tel" : "text"}
            autoComplete={stage === "name" ? "name" : stage === "email" ? "email" : stage === "phone" ? "tel" : stage === "business" ? "organization" : "off"}
            placeholder={isText ? placeholder : c.pickAbove} aria-label={isText ? placeholder : c.pickAbove} aria-invalid={!!inputError}
            onChange={e => { setInput(e.target.value); setInputError(""); }} />
          <button type="submit" disabled={!isText} aria-label={c.send}><ArrowUp /></button>
        </div>
      </form>
    </div>
  </div>;
}
