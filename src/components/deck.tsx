/**
 * Control deck pieces (iteration 7): everything a streamer does with questions, in one place.
 *
 * A question moves left to right through three lanes, and the same three lanes are used on the phone,
 * on a second monitor (/control/:handle) and in the owner's rail on the channel page:
 *
 *   Ask        write it, check it once, go live
 *   Open now   countdown, how many are in, stop answers
 *   Results    post YES / NO when answers close, then watch it become final and paid
 *
 * Iteration 8 (declutter): every fact is on screen once. A result that is needed is the first and
 * loudest thing on the board; nothing else explains itself in sentences. Several questions can be
 * open at once. Asking and posting a result both happen in place, in two taps.
 *
 * PLACEHOLDER: creator question API (create, stop answers, post result, cancel) + a realtime event
 * the moment answers close, so "Post the result" appears at once, on every screen the creator has open.
 */
import * as React from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Clock, Pencil } from "lucide-react";
import { useStore } from "@/lib/store";
import { pool, yesPct, type Market, type Side } from "@/data/markets";
import { VOID_REASONS, genericPresets } from "@/data/companion";
import { challengeEnds, clock, closedAt, resultDue, span, stageOf } from "@/lib/ledger";
import { SplitBar } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

/* ───────────────────────── Ask ───────────────────────── */

/**
 * Ask a YES/NO question in two taps: write, then check and go live. The check step exists because a
 * live question cannot be edited (it is written to the chain), so a typo has to be caught before.
 * `quiet` drops the button to secondary while a result is waiting, so the board has one loud thing.
 */
export function AskBox({ handle, prefill, quiet, className }: { handle: string; prefill?: string; quiet?: boolean; className?: string }) {
  const { createMarket, presets } = useStore();
  const [q, setQ] = React.useState(prefill ?? "");
  const [sec, setSec] = React.useState(120);
  const [checking, setChecking] = React.useState(false);
  const [showSaved, setShowSaved] = React.useState(false);
  React.useEffect(() => { if (prefill) { setQ(prefill); setChecking(false); } }, [prefill]);
  const saved = presets[handle]?.length ? presets[handle] : genericPresets;
  const clean = q.trim().replace(/\?*$/, "") + "?";
  const ok = q.trim().length >= 8;
  const label = ASK_DURATIONS.find((d) => d.s === sec)?.l;

  const live = () => {
    createMarket(handle, clean, saved.find((p) => p.question === clean)?.rule ?? DEFAULT_RULE, sec);
    toast.success("Live");
    setQ(""); setChecking(false);
  };

  if (checking) {
    return (
      <div className={cn("rounded-2xl border border-foreground/25 bg-card p-4", className)}>
        <p className="font-display text-xl font-bold leading-snug text-balance">{clean}</p>
        <p className="mt-1.5 text-sm text-muted-foreground">Open for {label}. Can’t be edited once live.</p>
        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <Button size="lg" onClick={live} autoFocus>Go live</Button>
          <Button size="lg" variant="outline" onClick={() => setChecking(false)}><Pencil /> Edit</Button>
        </div>
      </div>
    );
  }
  return (
    <form className={cn("rounded-2xl border bg-card p-4", className)} onSubmit={(e) => { e.preventDefault(); if (ok) setChecking(true); }}>
      <Input value={q} onChange={(e) => setQ(e.target.value.slice(0, 120))} placeholder="Ask a yes or no question" aria-label="Your question" className="h-12 text-base" autoComplete="off" />
      <div className="mt-3 grid grid-cols-6 rounded-lg border p-0.5" role="radiogroup" aria-label="Open for">
        {ASK_DURATIONS.map((d) => (
          <button key={d.s} type="button" role="radio" aria-checked={sec === d.s} aria-label={d.l} onClick={() => setSec(d.s)}
            className={cn("h-8 rounded-md font-mono text-xs tabular transition-colors", sec === d.s ? "bg-foreground font-bold text-background" : "text-muted-foreground hover:text-foreground")}>{d.k}</button>
        ))}
      </div>
      <Button type="submit" size="lg" variant={quiet ? "secondary" : "default"} className="mt-3 w-full" disabled={!ok}>Ask</Button>
      <button type="button" aria-expanded={showSaved} onClick={() => setShowSaved(!showSaved)} className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        Saved questions <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showSaved && "rotate-180")} />
      </button>
      {showSaved && (
        <ul className="mt-1.5 grid gap-0.5">
          {saved.slice(0, 5).map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { setQ(p.question); setSec(ASK_DURATIONS.some((d) => d.s === p.seconds) ? p.seconds : 120); setShowSaved(false); }} className="w-full truncate rounded-lg px-2 py-1.5 text-left text-sm text-label hover:bg-secondary hover:text-foreground">{p.question}</button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/* ───────────────────────── Open ───────────────────────── */

export function OpenCard({ m, onAskAgain }: { m: Market; onAskAgain?: (question: string) => void }) {
  const { closeMarket, extendMarket } = useStore();
  const secs = m.secondsLeft ?? 0;
  const empty = pool(m) === 0;
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-display text-base font-bold leading-snug">{m.question}</p>
        <span role="timer" className={cn("shrink-0 font-mono text-xl font-bold tabular", secs <= 30 && "text-warn")}>{timeLeft(secs)}</span>
      </div>
      {empty ? (
        <p className="mt-3 text-sm text-muted-foreground">No answers yet</p>
      ) : (
        <>
          <SplitBar m={m} className="mt-3" thin />
          <p className="mt-1.5 flex items-center justify-between font-mono text-xs tabular">
            <span className="text-yes">Yes {yesPct(m)}%</span>
            <span className="text-muted-foreground">{fmt(m.predictors)} in</span>
            <span className="text-no">{100 - yesPct(m)}% No</span>
          </p>
        </>
      )}
      <div className="mt-3 flex items-center gap-1.5">
        {empty && onAskAgain
          ? <Button variant="outline" size="sm" onClick={() => { closeMarket(m.id); onAskAgain(m.question); }}>Close and ask again</Button>
          : <Button variant="outline" size="sm" onClick={() => { closeMarket(m.id); toast("Answers stopped"); }}>Stop answers</Button>}
        <Button variant="ghost" size="sm" className="text-label" onClick={() => extendMarket(m.id, 60)}>+1 min</Button>
      </div>
    </div>
  );
}

/* ───────────────────────── Result ───────────────────────── */

/**
 * A closed question waiting for the creator: the one loud thing on the board. Two taps: pick what
 * happened, then confirm. The first tap never posts anything, so a bump mid-game can't settle a question.
 * `wide` lays it out as one row across the board (second monitor).
 */
export function ResultCard({ m, wide, className }: { m: Market; wide?: boolean; className?: string }) {
  const { proposeResult } = useStore();
  const now = useNow();
  const [pick, setPick] = React.useState<Side | "VOID" | null>(null);
  const [reason, setReason] = React.useState(VOID_REASONS[0]);
  const left = resultDue(m) - now;
  const post = () => {
    if (!pick) return;
    proposeResult(m.id, pick, pick === "VOID" ? reason : "");
    toast.success(pick === "VOID" ? "Cancelled. Everyone is refunded." : `Posted: ${pick === "YES" ? "Yes" : "No"}`);
  };
  return (
    <div className={cn("rounded-2xl border-2 border-warn/60 bg-warn-bg p-4", wide && "md:flex md:items-center md:gap-6 md:p-5", className)}>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-warn">Post the result</span>
          <span className={cn("font-mono text-xs tabular", left < 15 * 60_000 ? "font-bold text-live" : "text-muted-foreground")}>{span(left)} left</span>
        </p>
        <p className={cn("mt-1.5 font-display font-bold leading-snug text-balance", wide ? "text-xl md:text-2xl" : "text-xl")}>{m.question}</p>
      </div>

      <div className={cn("mt-3", wide && "md:mt-0 md:w-[380px] md:shrink-0")}>
        {pick === null ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="yes" className="h-14 rounded-xl text-lg font-extrabold" onClick={() => setPick("YES")}>Yes</Button>
              <Button variant="no" className="h-14 rounded-xl text-lg font-extrabold" onClick={() => setPick("NO")}>No</Button>
            </div>
            <button type="button" onClick={() => setPick("VOID")} className="mt-2.5 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Can’t be answered</button>
          </>
        ) : pick === "VOID" ? (
          <>
            <div className="grid gap-1.5" role="radiogroup" aria-label="Why can’t it be answered?">
              {VOID_REASONS.map((r) => (
                <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm", reason === r ? "border-foreground" : "text-label hover:border-input")}>
                  <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-full border", reason === r && "border-foreground bg-foreground text-background")}>{reason === r && <Check className="h-3 w-3" strokeWidth={3} />}</span>{r}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-2">
              <Button variant="destructive" size="lg" onClick={post}>Cancel and refund</Button>
              <Button variant="outline" size="lg" onClick={() => setPick(null)}>Back</Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Button variant={pick === "YES" ? "yes" : "no"} className="h-14 rounded-xl text-lg font-extrabold" onClick={post} autoFocus>Post {pick === "YES" ? "Yes" : "No"}</Button>
              <Button variant="outline" className="h-14 rounded-xl" onClick={() => setPick(null)}>Back</Button>
            </div>
            <p className="mt-2.5 text-xs text-muted-foreground">Can’t be changed after posting.</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Posted and finished ───────────────────────── */

/** One line: the question and where it is. No explanation; the creator has nothing to do here. */
export function PostedRow({ m }: { m: Market }) {
  useNow(15_000);
  const stage = stageOf(m);
  const side = m.outcome ? <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{m.outcome === "YES" ? "Yes" : "No"}</b> : null;
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5">
      <p className={cn("min-w-0 flex-1 truncate text-sm", stage === "paid" || stage === "void" ? "text-label" : "font-semibold")}>{m.question}</p>
      <p className="shrink-0 text-xs text-muted-foreground">
        {stage === "challenge" ? <>{side} · final <span className="tabular">{clock(challengeEnds(m))}</span></>
          : stage === "held" ? <span className="text-warn">Challenged</span>
          : stage === "paid" ? <>{side} · paid</>
          : "Cancelled"}
      </p>
    </div>
  );
}

function Lane({ title, count, children, empty }: { title: string; count?: number; children: React.ReactNode; empty?: string }) {
  const none = React.Children.toArray(children).length === 0;
  return (
    <section className="min-w-0">
      <h2 className="mb-2.5 flex items-baseline gap-2 font-sans text-sm font-semibold tracking-normal text-label">{title}{!!count && <span className="font-mono text-xs font-normal tabular text-muted-foreground">{count}</span>}</h2>
      <div className="space-y-2">{none && empty ? <p className="px-1 py-2 text-sm text-muted-foreground">{empty}</p> : children}</div>
    </section>
  );
}

/**
 * The whole board. A result to post sits on top, full width. Below it: Ask, Open, Results.
 * `rail` stacks everything for a narrow column (phone, or the owner's rail on the channel page).
 */
export function DeckBoard({ handle, rail = false, className }: { handle: string; rail?: boolean; className?: string }) {
  const d = useDeck(handle);
  const [prefill, setPrefill] = React.useState<string | undefined>();
  const [showDone, setShowDone] = React.useState(false);

  const todo = d.todo.length > 0 && <div className="space-y-2.5">{d.todo.map((m) => <ResultCard key={m.id} m={m} wide={!rail} />)}</div>;
  const ask = <Lane title="Ask"><AskBox handle={handle} prefill={prefill} quiet={d.todo.length > 0} /></Lane>;
  const open = (
    <Lane title="Open" count={d.open.length} empty="Nothing open">
      {d.open.map((m) => <OpenCard key={m.id} m={m} onAskAgain={setPrefill} />)}
    </Lane>
  );
  const results = (
    <Lane title="Results" empty="Nothing yet">
      {d.posted.map((m) => <PostedRow key={m.id} m={m} />)}
      {d.done.length > 0 && (
        <button key="toggle" type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)} className="inline-flex items-center gap-1 px-1 py-1 text-xs text-muted-foreground hover:text-foreground">
          Finished <span className="font-mono tabular">{d.done.length}</span> <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showDone && "rotate-180")} />
        </button>
      )}
      {showDone && d.done.map((m) => <PostedRow key={m.id} m={m} />)}
    </Lane>
  );

  return (
    <div className={cn(rail ? "space-y-6" : "space-y-6", className)}>
      {todo}
      <div className={cn(rail ? "space-y-6" : "grid gap-6 md:grid-cols-3")}>
        {ask}
        {open}
        {results}
      </div>
    </div>
  );
}

/** Small clock used in the deck header. */
export function DeckClock() {
  const now = useNow();
  return <span className="inline-flex items-center gap-1 font-mono text-sm tabular text-label"><Clock className="h-3.5 w-3.5" />{clock(now)}</span>;
}
