"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LgButton, Tag } from "@/components/lg";
import {
  POSE, STEPS, STORAGE_KEY, canContinue, estimate, nextStep, parseStored, prevStep, speech, summary, withPlan, words,
  type Answers, type Experience, type Goal, type GrowType, type HubInterest, type StepKey, type Stored, type StrainType,
} from "@/lib/onboarding";
import { parseBrDate } from "@/shared/lib/dates";

/**
 * Onboarding animado (UX item 31; Figma OB·W 01–11, seção 2512:1072). O palco à esquerda com o Bobby e a fala em
 * karaokê; a pergunta num painel fixo à direita (no celular, embaixo). Barra de 11 segmentos, ❚❚ pausa e PULAR ›.
 * Sem áudio. As respostas ficam no navegador; "Salvar meu painel" leva a Criar conta e o ambiente e a planta são
 * criados no app, depois do e-mail confirmado. Com "reduzir movimento", só fade e a fala aparece inteira.
 */

const POSE_SRC: Record<string, string> = {
  feliz: "/onboarding/bobby-feliz.png", calmo: "/onboarding/bobby-calmo.png", lendo: "/onboarding/bobby-lendo.png",
  curioso: "/onboarding/bobby-curioso.svg", rega: "/onboarding/bobby-rega.svg",
};
const WORD_MS = 220;
const AUTO_NEXT_MS = 1600;
const NO_PANEL: StepKey[] = ["intro", "hello"];

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduce(q.matches);
    set();
    q.addEventListener("change", set);
    return () => q.removeEventListener("change", set);
  }, []);
  return reduce;
}

function save(state: Stored) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* sem armazenamento: segue sem guardar */ }
}

/** Chip de escolha (rádio): claro com traço; escolhido, escuro. */
function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick}
      className={`type-label min-h-9 rounded-full border px-3 cursor-pointer ${on ? "border-display bg-display text-surface" : "border-display bg-surface text-display hover:bg-surface-high"}`}>{label}</button>
  );
}
function Choices<T extends string>({ label, value, options, onPick }: { label: string; value: T | undefined; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, text]) => <Chip key={v} label={text} on={value === v} onClick={() => onPick(v)} />)}
    </div>
  );
}

function Panel({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section aria-label={title} className="ob-slide flex w-full max-w-[400px] flex-col gap-3 rounded-2xl border border-stroke bg-surface p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
      <h2 className="type-label text-display">{title}</h2>
      {children}
      {footer && <div className="flex pt-1">{footer}</div>}
    </section>
  );
}

export function Onboarding({ plano, periodo }: { plano: string | null; periodo: string | null }) {
  const reduce = useReducedMotion();
  const [state, setState] = useState<Stored>({ v: 1, answers: {}, step: "intro", done: false, applied: false, synced: false });
  const [loaded, setLoaded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [shown, setShown] = useState(0);
  const [dateText, setDateText] = useState("");
  const [dateError, setDateError] = useState("");
  const a = state.answers;
  const step = state.step;
  const signUp = withPlan("/criar-conta", { plano, periodo });
  const signIn = withPlan("/entrar", { plano, periodo });

  // Volta de onde parou (o navegador guarda as respostas até a conta existir).
  useEffect(() => {
    let stored: Stored | null = null;
    try { stored = parseStored(window.localStorage.getItem(STORAGE_KEY)); } catch { stored = null; }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored && !stored.applied) { setState(stored); if (stored.answers.startDate) setDateText(stored.answers.startDate.split("-").reverse().join("/")); }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) save(state); }, [state, loaded]);

  const parts = speech(step, a);
  const list = words(parts);
  // Karaokê: uma palavra por vez; pausa congela; com "reduzir movimento", a fala aparece inteira.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(reduce ? list.length : 0);
  }, [step, reduce, list.length]);
  useEffect(() => {
    if (paused || shown >= list.length) return;
    const t = setTimeout(() => setShown(s => s + 1), shown === 0 ? 300 : WORD_MS);
    return () => clearTimeout(t);
  }, [shown, paused, list.length]);
  const spoken = shown >= list.length;

  const go = (to: StepKey | null) => { if (to) { setState(s => ({ ...s, step: to })); setPaused(false); } };
  const next = () => go(nextStep(step, a));
  const set = (patch: Partial<Answers>) => setState(s => ({ ...s, answers: { ...s.answers, ...patch } }));

  // A reação ao nome e o cartão calculado seguem sozinhos depois da fala; a abertura espera o toque.
  const auto = step === "hello" || step === "estimate";
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!auto || !spoken || paused) return;
    timer.current = setTimeout(() => go(nextStep(step, a)), AUTO_NEXT_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  });

  // Tocar no palco: completa a fala; com ela completa, numa etapa sem pergunta, avança.
  const tapStage = () => { if (!spoken) setShown(list.length); else if (auto || step === "intro") next(); };

  const index = STEPS.indexOf(step);
  const est = estimate(a, new Date());
  const sum = summary(a, new Date());

  const continueBtn = <LgButton label="Continuar" onClick={next} disabled={!canContinue(step, a)} />;
  let panel: ReactNode = null;
  if (step === "age") panel = (
    <Panel title="Você tem 18 anos ou mais?" footer={continueBtn}>
      <Choices label="Idade" value={a.adult === undefined ? undefined : a.adult ? "sim" : "nao"} options={[["sim", "Sim, tenho 18+"], ["nao", "Não"]]} onPick={v => set({ adult: v === "sim" })} />
      {a.adult === false && <p className="type-text text-text">O LetsGrow é só para maiores de 18 anos.</p>}
    </Panel>
  );
  if (step === "name") panel = (
    <Panel title="Como posso te chamar?" footer={continueBtn}>
      <input autoFocus value={a.name ?? ""} onChange={e => set({ name: e.target.value.slice(0, 40) })} onKeyDown={e => { if (e.key === "Enter" && canContinue("name", a)) next(); }}
        placeholder="Seu apelido" aria-label="Seu apelido" autoComplete="nickname"
        className="type-text h-12 rounded-[10px] border border-display bg-surface px-3 text-text-primary outline-none placeholder:text-text-secondary focus:ring-2 focus:ring-primary/30" />
    </Panel>
  );
  if (step === "experience") panel = (
    <Panel title="Sua experiência" footer={continueBtn}>
      <Choices<Experience> label="Sua experiência" value={a.experience} options={[["iniciante", "Primeiro cultivo"], ["algum", "Já cultivo"]]} onPick={v => set({ experience: v })} />
    </Panel>
  );
  if (step === "where") panel = (
    <Panel title="Onde fica sua planta?" footer={continueBtn}>
      <Choices<GrowType> label="Onde fica sua planta" value={a.growType} options={[["indoor", "Indoor"], ["outdoor", "Outdoor"], ["greenhouse", "Estufa"]]} onPick={v => set({ growType: v })} />
    </Panel>
  );
  if (step === "plant") panel = (
    <Panel title="Sobre a planta" footer={<LgButton label="Continuar" onClick={() => {
      if (a.startDate !== null && dateText.trim()) {
        const d = parseBrDate(dateText);
        if (d === "invalid" || d === null) { setDateError("Use o formato DD/MM/AAAA, sem data no futuro, ou toque em \"Não sei a data\"."); return; }
        setDateError(""); const patched = { ...a, startDate: d };
        setState(s => ({ ...s, answers: patched, step: nextStep("plant", patched)! }));
        return;
      }
      next();
    }} />}>
      <Choices<StrainType> label="Tipo da planta" value={a.strainType} options={[["auto", "Automática"], ["photo", "Fotoperiódica"], ["unknown", "Não sei"]]} onPick={v => set({ strainType: v })} />
      <input value={a.startDate === null ? "" : dateText} disabled={a.startDate === null} inputMode="numeric" placeholder="Data de início · DD/MM/AAAA" aria-label="Data de início"
        onChange={e => { setDateText(e.target.value.replace(/[^\d/]/g, "").slice(0, 10)); setDateError(""); }}
        className="type-text h-12 rounded-[10px] border border-display bg-surface px-3 text-text-primary outline-none placeholder:text-text-secondary disabled:opacity-50 focus:ring-2 focus:ring-primary/30" />
      <div className="flex"><Chip label="Não sei a data" on={a.startDate === null} onClick={() => { set({ startDate: a.startDate === null ? undefined : null }); setDateError(""); }} /></div>
      {dateError && <p role="alert" className="type-text text-state-error">{dateError}</p>}
    </Panel>
  );
  if (step === "estimate" && est) panel = (
    <section aria-label="Sua planta, estimativa" className="ob-slide flex w-full max-w-[400px] flex-col gap-3 rounded-2xl border border-stroke bg-surface p-4">
      <Tag>Sua planta · {a.strainType === "auto" ? "automática" : "fotoperiódica"} · estimativa</Tag>
      <div className="flex items-center gap-3">
        <span className="flex flex-col items-center rounded-lg bg-display px-3 py-1 text-surface"><span className="type-label">Sem</span><span className="type-digit">{String(est.week).padStart(2, "0")}</span></span>
        <span className="flex flex-col"><span className="type-strong text-text-primary">Semana {est.week}</span><span className="type-text text-text-secondary">Colheita prevista: {est.harvestMonth}</span></span>
      </div>
      <Tag tone="action">Próximo: acompanhar a fase</Tag>
      <p className="type-text text-text-secondary">É uma estimativa pelo tipo e pela data que você informou.</p>
    </section>
  );
  if (step === "hub") panel = (
    <Panel title="Hub LetsGrow" footer={continueBtn}>
      <Choices<HubInterest> label="Hub LetsGrow" value={a.hub} options={[["tenho", "Já tenho"], ["quero_conhecer", "Quero conhecer"], ["agora_nao", "Agora não"]]} onPick={v => set({ hub: v })} />
    </Panel>
  );
  if (step === "goal") panel = (
    <Panel title="Seu objetivo" footer={<LgButton label="Continuar" disabled={!canContinue("goal", a)} onClick={() => setState(s => ({ ...s, done: true, step: "summary" }))} />}>
      <Choices<Goal> label="Seu objetivo" value={a.goal} options={[["aprender_basico", "Aprender o básico"], ["registrar_cultivo", "Registrar o cultivo"], ["controlar_ambiente", "Controlar o ambiente"]]} onPick={v => set({ goal: v })} />
    </Panel>
  );
  if (step === "summary") {
    const row = (label: string, value: string, to: StepKey) => (
      <div className="flex items-start gap-3 border-b border-stroke pb-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1"><span className="type-label text-display">{label}</span><span className="type-strong text-text-primary">{value}</span></div>
        <button type="button" onClick={() => go(to)} className="type-label min-h-8 text-display hover:underline cursor-pointer">Editar ›</button>
      </div>
    );
    panel = (
      <div className="ob-slide flex w-full max-w-[400px] flex-col gap-3">
        <section aria-label="Seu painel" className="flex flex-col gap-3 rounded-2xl border border-stroke bg-surface p-4">
          {row("Ambiente", sum.grow, "where")}
          {row("Planta", sum.plant, "plant")}
          {row("Hub", sum.hub, "hub")}
          <div className="flex flex-col gap-1">
            <span className="type-label text-display">Plano sugerido</span>
            <ol className="type-text flex flex-col gap-1 text-text">{sum.plan.map((p, i) => <li key={p}>{i + 1}. {p}</li>)}</ol>
          </div>
        </section>
        <div className="flex"><LgButton label="Salvar meu painel" href={signUp} /></div>
        <p className="type-text text-text-secondary">Para salvar, crie sua conta (e-mail e senha) no próximo passo.</p>
        <Link href={signIn} className="type-label self-start text-display hover:underline">Já tenho conta ›</Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      {/* Barra de 11 segmentos, ❚❚ pausa e PULAR ›. */}
      <div className="flex items-center gap-4 px-4 pt-4 md:px-8 md:pt-8">
        <div className="flex flex-1 gap-1" role="progressbar" aria-label="Progresso do onboarding" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={index + 1}>
          {STEPS.map((s, i) => <span key={s} className={`h-1 flex-1 rounded-full ${i <= index ? "bg-display" : "bg-stroke"}`} />)}
        </div>
        <button type="button" onClick={() => setPaused(p => !p)} aria-label={paused ? "Continuar a fala" : "Pausar a fala"} aria-pressed={paused}
          className="type-label flex h-8 w-8 items-center justify-center rounded-md text-display hover:bg-bg cursor-pointer">{paused ? "▶" : "❚❚"}</button>
        <Link href={signUp} className="type-label min-h-8 content-center text-display hover:underline">Pular ›</Link>
      </div>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
        {/* Palco: a pose com mola, a fala em karaokê. Tocar completa a fala ou avança. */}
        <button type="button" onClick={tapStage} aria-label={spoken ? (auto || step === "intro" ? "Avançar" : parts.join(" ")) : "Mostrar a fala inteira"}
          className="flex flex-col items-center justify-center gap-6 px-6 py-8 text-center cursor-pointer lg:py-0">
          <img key={POSE[step]} src={POSE_SRC[POSE[step]]} alt="" className="ob-pop h-[220px] w-auto object-contain lg:h-[300px]" />
          <p aria-live="polite" className="type-strong max-w-[520px]">
            {list.map((w, i) => (
              <span key={`${step}-${i}`} className={`transition-colors duration-200 ${i < shown ? (w.strong ? "text-text-primary" : "text-text-secondary") : "text-transparent"}`}>{w.text}{i < list.length - 1 ? " " : ""}</span>
            ))}
          </p>
          {step === "intro" && spoken && <span className="type-label text-text-secondary">Toque para começar</span>}
        </button>
        {/* Painel da pergunta: fixo à direita no desktop, embaixo no celular. */}
        <div className="flex items-start justify-center px-4 pb-10 lg:items-center lg:px-8">
          {!NO_PANEL.includes(step) && spoken ? <div key={step} className="flex w-full justify-center">{panel}</div> : null}
          {step === "intro" && (
            <Link href={signIn} className="type-label text-display hover:underline lg:absolute lg:bottom-10">Já tenho conta ›</Link>
          )}
        </div>
      </div>
      {index > 0 && step !== "summary" && (
        <button type="button" onClick={() => go(prevStep(step, a))} className="type-label fixed bottom-4 left-4 min-h-8 text-display hover:underline cursor-pointer md:left-8">‹ Voltar</button>
      )}
    </div>
  );
}
