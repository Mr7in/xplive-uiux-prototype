/**
 * The creator's side of predictions (iteration 9, rebuilt from scratch).
 *
 * Two things only, the same on a phone, a second monitor, Studio and the creator's own channel page:
 *
 *   1. One bar to ask: say it (mic) or type it, then "Go live".
 *   2. One list of your questions. Each row shows where it is and carries its one action:
 *        open              31% yes · 141 in · 01:34            [Stop]
 *        answers closed    "What happened?"            [Yes] [No]  Cancel
 *        result posted     Yes · final 13:10
 *        finished          folded away
 *
 * No lanes, no helper text, no second screen. Posting a result takes two taps (pick, then confirm)
 * because it cannot be undone.
 *
 * PLACEHOLDER: creator question API (create, stop answers, post result, cancel) + a realtime event when
 * answers close. Voice uses the browser's speech recognition where it exists and is otherwise emulated;
 * production needs a real speech-to-text service that works in OBS docks and on iOS.
 */
import * as React from "react";
import { toast } from "sonner";
import { ChevronDown, Clock, Mic } from "lucide-react";
import { useStore } from "@/lib/store";
import { pool, yesPct, type Market, type Side } from "@/data/markets";
import { genericPresets } from "@/data/companion";
import { challengeEnds, clock, closedAt, resultDue, stageOf } from "@/lib/ledger";
import { Button } from "@/components/ui/button";
import { cn, fmt, timeLeft } from "@/lib/utils";

export const ASK_DURATIONS = [
  { s: 60, l: "1 min", k: "1m" }, { s: 120, l: "2 min", k: "2m" }, { s: 300, l: "5 min", k: "5m" }, { s: 600, l: "10 min", k: "10m" }, { s: 1800, l: "30 min", k: "30m" }, { s: 3600, l: "1 h", k: "1h" },
];
const DEFAULT_RULE = "Decided by what viewers can see on stream.";

export function useNow(ms = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}

/** A creator's questions by lane. */
export function useDeck(handle: string) {
  const { markets } = useStore();
  const mine = markets.filter((m) => m.handle === handle);
  const at = (m: Market) => stageOf(m);
  return {
    open: mine.filter((m) => at(m) === "open").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)),
    todo: mine.filter((m) => at(m) === "result").sort((a, b) => resultDue(a) - resultDue(b)),
    posted: mine.filter((m) => at(m) === "challenge" || at(m) === "held").sort((a, b) => challengeEnds(a) - challengeEnds(b)),
    done: mine.filter((m) => at(m) === "paid" || at(m) === "void").sort((a, b) => closedAt(b) - closedAt(a)),
  };
}

/* ───────────────────────── Voice ───────────────────────── */

/**
 * Speech to text for the ask bar. Uses the browser's recognizer when there is one; if it is missing,
 * blocked or hears nothing, it types out `sample` instead so the flow can always be shown.
 */
function useVoice(onText: (t: string) => void, sample: string) {
  const [listening, setListening] = React.useState(false);
  const stopRef = React.useRef<() => void>(() => {});
  React.useEffect(() => () => stopRef.current(), []);

  const emulate = React.useCallback(() => {
    let i = 0;
    const t = window.setInterval(() => {
      i += 1;
      onText(sample.slice(0, i));
      if (i >= sample.length) { window.clearInterval(t); setListening(false); }
    }, 32);
    stopRef.current = () => { window.clearInterval(t); setListening(false); };
  }, [onText, sample]);

  const start = () => {
    if (listening) { stopRef.current(); return; }
    setListening(true);
    onText("");
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) { const w = window.setTimeout(emulate, 600); stopRef.current = () => { window.clearTimeout(w); setListening(false); }; return; }
    let heard = false, done = false;
    const fallback = () => { if (done) return; done = true; if (heard) setListening(false); else emulate(); };
    try {
      const rec = new SR();
      rec.lang = "en-US"; rec.interimResults = true; rec.maxAlternatives = 1;
      rec.onresult = (e: any) => { heard = true; onText(Array.from(e.results as ArrayLike<any>).map((r: any) => r[0].transcript).join("")); };
      rec.onerror = fallback;
      rec.onend = fallback;
      rec.start();
      stopRef.current = () => { done = true; try { rec.stop(); } catch { /* already stopped */ } setListening(false); };
    } catch { fallback(); }
  };
  return { listening, start };
}

/* ───────────────────────── Ask ───────────────────────── */

/** Say it or type it, then go live. `stack` puts the button on its own row for narrow columns. */
export function AskBar({ handle, stack, className }: { handle: string; stack?: boolean; className?: string }) {
  const { createMarket, presets, markets } = useStore();
  const [q, setQ] = React.useState("");
  const [sec, setSec] = React.useState(120);
  const [focus, setFocus] = React.useState(false);
  const goRef = React.useRef<HTMLButtonElement>(null);
  const saved = presets[handle]?.length ? presets[handle] : genericPresets;
  const running = new Set(markets.filter((m) => m.handle === handle).map((m) => m.question));
  const sample = (saved.find((p) => !running.has(p.question)) ?? saved[0]).question;
  const voice = useVoice(setQ, sample);
  const was = React.useRef(false);
  React.useEffect(() => { if (was.current && !voice.listening && q) goRef.current?.focus(); was.current = voice.listening; }, [voice.listening, q]);

  const clean = q.trim().replace(/\?*$/, "") + "?";
  const ok = q.trim().length >= 8 && !voice.listening;
  const live = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    createMarket(handle, clean, saved.find((p) => p.question === clean)?.rule ?? DEFAULT_RULE, sec);
    toast.success("Your question is live");
    setQ("");
  };

  return (
    <form onSubmit={live} className={cn("relative rounded-2xl border bg-card p-2", stack ? "grid grid-cols-[auto_minmax(0,1fr)] gap-2" : "flex items-center gap-2", voice.listening && "border-live/60", className)}>
      <button type="button" onClick={voice.start} aria-pressed={voice.listening} aria-label={voice.listening ? "Stop listening" : "Ask by voice"}
        className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-xl transition-colors", voice.listening ? "animate-live-pulse bg-live text-white" : "bg-secondary text-foreground hover:bg-surface")}>
        <Mic className="h-5 w-5" />
      </button>
      <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 120))} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        placeholder={voice.listening ? "Listening…" : "Ask a yes or no question"} aria-label="Your question" autoComplete="off"
        className="h-12 min-w-0 flex-1 bg-transparent px-1 text-lg font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground" />
      <div className={cn("flex items-center gap-2", stack && "col-span-2")}>
        <select value={sec} onChange={(e) => setSec(Number(e.target.value))} aria-label="Open for" className="h-12 cursor-pointer rounded-xl bg-transparent px-2 text-sm text-label outline-none hover:text-foreground">
          {ASK_DURATIONS.map((d) => <option key={d.s} value={d.s}>{d.l}</option>)}
        </select>
        <Button ref={goRef} type="submit" size="lg" className={cn("h-12", stack && "flex-1")} disabled={!ok}>Go live</Button>
      </div>
      {focus && !q && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border bg-popover py-1 shadow-lg">
          {saved.slice(0, 5).map((p) => (
            <li key={p.id}><button type="button" onMouseDown={(e) => { e.preventDefault(); setQ(p.question); if (ASK_DURATIONS.some((d) => d.s === p.seconds)) setSec(p.seconds); }} className="block w-full truncate px-4 py-2 text-left text-sm text-label hover:bg-secondary hover:text-foreground">{p.question}</button></li>
          ))}
        </ul>
      )}
    </form>
  );
}

/* ───────────────────────── One question, one row ───────────────────────── */

const yn = (s: Side) => (s === "YES" ? "Yes" : "No");

/** A creator's question at whatever stage it is in, with the one action that stage has. */
export function QuestionRow({ m, className }: { m: Market; className?: string }) {
  const { closeMarket, proposeResult } = useStore();
  useNow(m.status === "open" || m.status === "awaiting" ? 1000 : 15_000);
  const [pick, setPick] = React.useState<Side | "VOID" | null>(null);
  const stage = stageOf(m);
  const side = m.outcome ? <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{yn(m.outcome)}</b> : null;
  const post = () => {
    if (!pick) return;
    proposeResult(m.id, pick, pick === "VOID" ? "Cancelled by the creator" : "");
    toast.success(pick === "VOID" ? "Cancelled. Everyone is refunded." : `Result posted: ${yn(pick)}`);
  };

  if (stage === "result") {
    return (
      <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border-2 border-warn/60 bg-warn-bg px-4 py-3.5", className)}>
        <div className="min-w-[60%] flex-1">
          <p className="text-xs font-semibold text-warn">What happened?</p>
          <p className="mt-0.5 font-display text-lg font-bold leading-snug text-balance">{m.question}</p>
        </div>
        <div className="flex items-center gap-2">
          {pick === null ? (
            <>
              <Button variant="yes" className="h-12 w-24 rounded-xl text-base font-extrabold" onClick={() => setPick("YES")}>Yes</Button>
              <Button variant="no" className="h-12 w-24 rounded-xl text-base font-extrabold" onClick={() => setPick("NO")}>No</Button>
              <button type="button" onClick={() => setPick("VOID")} className="px-2 text-sm text-muted-foreground hover:text-foreground">Cancel</button>
            </>
          ) : (
            <>
              <Button variant={pick === "YES" ? "yes" : pick === "NO" ? "no" : "destructive"} className="h-12 rounded-xl px-5 text-base font-extrabold" onClick={post} autoFocus>{pick === "VOID" ? "Refund everyone" : `Post ${yn(pick)}`}</Button>
              <Button variant="outline" className="h-12 rounded-xl" onClick={() => setPick(null)}>Back</Button>
            </>
          )}
        </div>
      </div>
    );
  }

  const secs = m.secondsLeft ?? 0;
  const quiet = stage === "paid" || stage === "void";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-card px-4 py-3", className)}>
      <p className={cn("min-w-[50%] flex-1 leading-snug", quiet ? "text-sm text-label" : "font-semibold")}>{m.question}</p>
      {stage === "open" ? (
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">{pool(m) === 0 ? "No answers yet" : <><span className="text-yes">{yesPct(m)}% yes</span> · {fmt(m.predictors)} in</>}</span>
          <span role="timer" className={cn("font-mono text-lg font-bold tabular", secs <= 30 && "text-warn")}>{timeLeft(secs)}</span>
          <Button variant="outline" size="sm" onClick={() => { closeMarket(m.id); toast("Answers stopped"); }}>Stop</Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {stage === "challenge" ? <>{side} · final <span className="tabular">{clock(challengeEnds(m))}</span></>
            : stage === "held" ? <span className="text-warn">Challenged, under review</span>
            : stage === "paid" ? <>{side} · paid</>
            : "Cancelled"}
        </p>
      )}
    </div>
  );
}

/** The whole creator surface: the ask bar, then one list. `stack` is for narrow columns. */
export function DeckBoard({ handle, stack = false, className }: { handle: string; stack?: boolean; className?: string }) {
  const d = useDeck(handle);
  const [showDone, setShowDone] = React.useState(false);
  const rows = [...d.todo, ...d.open, ...d.posted];
  return (
    <div className={cn("space-y-2.5", className)}>
      <AskBar handle={handle} stack={stack} className={rows.length ? "mb-5" : undefined} />
      {rows.map((m) => <QuestionRow key={m.id} m={m} />)}
      {d.done.length > 0 && (
        <button type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)} className="inline-flex items-center gap-1 px-1 pt-1 text-sm text-muted-foreground hover:text-foreground">
          Finished <span className="font-mono text-xs tabular">{d.done.length}</span> <ChevronDown className={cn("h-4 w-4 transition-transform", showDone && "rotate-180")} />
        </button>
      )}
      {showDone && d.done.map((m) => <QuestionRow key={m.id} m={m} />)}
    </div>
  );
}

/* Names older screens (Studio dashboard, creator tasks) still import. */
export const AskBox = AskBar;
export const OpenCard = QuestionRow;
export const ResultCard = QuestionRow;

/** Small clock used in the deck header. */
export function DeckClock() {
  const now = useNow();
  return <span className="inline-flex items-center gap-1 font-mono text-sm tabular text-label"><Clock className="h-3.5 w-3.5" />{clock(now)}</span>;
}
