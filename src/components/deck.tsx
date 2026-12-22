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
 * The strip on top always says the one thing to do now. Several questions can be open at once.
 * Nothing here navigates away: asking and posting a result both happen in place, in two taps.
 *
 * PLACEHOLDER: creator question API (create, stop answers, post result, cancel) + a realtime event
 * the moment answers close, so "Post the result" appears at once, on every screen the creator has open.
 */
import * as React from "react";
import { toast } from "sonner";
import { AlarmClock, ArrowRight, Check, Clock, Pencil, Plus, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { pool, yesPct, type Market, type Side } from "@/data/markets";
import { VOID_REASONS, genericPresets } from "@/data/companion";
import { challengeEnds, clock, closedAt, paidAt, resultDue, span, stageOf } from "@/lib/ledger";
import { SplitBar } from "@/components/xp";
import { StageBar } from "@/components/trust";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, compactUSDC, fmt, fmtUSD2, timeLeft } from "@/lib/utils";

export const ASK_DURATIONS = [
  { s: 60, l: "1 min" }, { s: 120, l: "2 min" }, { s: 300, l: "5 min" }, { s: 600, l: "10 min" }, { s: 1800, l: "30 min" }, { s: 3600, l: "1 h" },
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

/* ───────────────────────── Now strip ───────────────────────── */

/** One line that always answers "what do I do now?". */
export function NowStrip({ handle, className }: { handle: string; className?: string }) {
  const d = useDeck(handle);
  useNow();
  const next = d.open[0];
  const state = d.todo.length ? "todo" : next ? "open" : "idle";
  return (
    <div role="status" className={cn("flex items-center gap-3 rounded-xl px-4 py-3", state === "todo" ? "bg-warn-banner text-warn" : "bg-secondary", className)}>
      <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", state === "todo" ? "bg-warn" : state === "open" ? "animate-live-pulse bg-lime" : "bg-muted-foreground/60")} />
      <p className="min-w-0 flex-1 font-display text-lg font-bold leading-tight">
        {state === "todo" ? (d.todo.length > 1 ? `Post ${d.todo.length} results` : "Post the result")
          : state === "open" ? (d.open.length > 1 ? `${d.open.length} questions open` : "1 question open")
          : "Nothing running"}
        <span className={cn("ml-2 font-sans text-sm font-normal max-sm:hidden", state === "todo" ? "text-warn" : "text-label")}>
          {state === "todo" ? `“${d.todo[0].question}”`
            : state === "open" ? "Nothing to do until answers close."
            : "Ask your next question."}
        </span>
      </p>
      {state === "open" && <span className="shrink-0 font-mono text-lg font-bold tabular">{timeLeft(next.secondsLeft ?? 0)}</span>}
      {state === "todo" && <span className="shrink-0 font-mono text-sm tabular">{span(resultDue(d.todo[0]) - Date.now())} left</span>}
    </div>
  );
}

/* ───────────────────────── Ask ───────────────────────── */

/**
 * Ask a YES/NO question in two taps: write, then check and go live. The check step exists because a
 * live question cannot be edited (it is written to the chain), so a typo has to be caught before.
 */
export function AskBox({ handle, prefill, className }: { handle: string; prefill?: string; className?: string }) {
  const { createMarket, presets } = useStore();
  const [q, setQ] = React.useState(prefill ?? "");
  const [sec, setSec] = React.useState(120);
  const [checking, setChecking] = React.useState(false);
  React.useEffect(() => { if (prefill) { setQ(prefill); setChecking(false); } }, [prefill]);
  const saved = presets[handle]?.length ? presets[handle] : genericPresets;
  const clean = q.trim().replace(/\?*$/, "") + "?";
  const ok = q.trim().length >= 8;
  const label = ASK_DURATIONS.find((d) => d.s === sec)?.l;

  const live = () => {
    createMarket(handle, clean, saved.find((p) => p.question === clean)?.rule ?? DEFAULT_RULE, sec);
    toast.success("Your question is live", { description: `Open for ${label}.` });
    setQ(""); setChecking(false);
  };

  if (checking) {
    return (
      <div className={cn("rounded-2xl border border-foreground/25 bg-card p-4", className)}>
        <p className="text-sm text-label">Check it. A live question can’t be edited.</p>
        <p className="mt-2 font-display text-xl font-bold leading-snug text-balance">{clean}</p>
        <p className="mt-1.5 text-sm text-muted-foreground">Viewers answer Yes or No · open for {label}</p>
        <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
          <Button size="lg" onClick={live} autoFocus>Go live</Button>
          <Button size="lg" variant="outline" onClick={() => setChecking(false)}><Pencil /> Edit</Button>
        </div>
      </div>
    );
  }
  return (
    <form className={cn("rounded-2xl border bg-card p-4", className)} onSubmit={(e) => { e.preventDefault(); if (ok) setChecking(true); }}>
      <label htmlFor={`ask-${handle}`} className="text-sm font-semibold">Ask a Yes or No question</label>
      <Input id={`ask-${handle}`} value={q} onChange={(e) => setQ(e.target.value.slice(0, 120))} placeholder="Will I win this round?" className="mt-2 h-12 text-base" autoComplete="off" />
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Open for">
        {ASK_DURATIONS.map((d) => (
          <button key={d.s} type="button" role="radio" aria-checked={sec === d.s} onClick={() => setSec(d.s)}
            className={cn("h-9 rounded-full border px-3 text-sm transition-colors", sec === d.s ? "border-foreground bg-foreground font-semibold text-background" : "text-label hover:border-input hover:text-foreground")}>{d.l}</button>
        ))}
      </div>
      <Button type="submit" size="lg" className="mt-3 w-full" disabled={!ok}>Check and go live <ArrowRight /></Button>
      {!q && (
        <div className="mt-4 border-t pt-3">
          <p className="text-xs text-muted-foreground">Your saved questions</p>
          <ul className="mt-1.5 grid gap-1">
            {saved.slice(0, 4).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => { setQ(p.question); setSec(ASK_DURATIONS.some((d) => d.s === p.seconds) ? p.seconds : 120); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-label hover:bg-secondary hover:text-foreground">
                  <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{p.question}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

/* ───────────────────────── Open now ───────────────────────── */

export function OpenCard({ m, onAskAgain }: { m: Market; onAskAgain?: (question: string) => void }) {
  const { closeMarket, extendMarket } = useStore();
  const secs = m.secondsLeft ?? 0;
  const empty = pool(m) === 0;
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-display text-base font-bold leading-snug">{m.question}</p>
        <span role="timer" className={cn("shrink-0 font-mono text-2xl font-bold tabular", secs <= 30 && "text-warn")}>{timeLeft(secs)}</span>
      </div>
      {empty ? (
        <p className="mt-2 text-sm text-muted-foreground">Nobody has answered yet.</p>
      ) : (
        <>
          <SplitBar m={m} className="mt-3" thin />
          <p className="mt-1.5 flex items-center justify-between font-mono text-xs tabular">
            <span className="text-yes">Yes {yesPct(m)}%</span>
            <span className="inline-flex items-center gap-1 text-label"><Users className="h-3 w-3" />{fmt(m.predictors)} in · {compactUSDC(pool(m))}</span>
            <span className="text-no">{100 - yesPct(m)}% No</span>
          </p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => { closeMarket(m.id); toast(empty ? "Closed. Nobody had answered, so there is nothing to settle." : "Answers stopped. Post the result when you know it."); }}>Stop answers</Button>
        <Button variant="ghost" size="sm" onClick={() => extendMarket(m.id, 60)}>+1 min</Button>
        {empty && onAskAgain && (
          <button type="button" className="ml-auto text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            onClick={() => { closeMarket(m.id); onAskAgain(m.question); toast("Closed. Fix the text and go live again."); }}>Typo? Close and ask again</button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Result ───────────────────────── */

/**
 * A closed question waiting for the creator. Two taps: pick what happened, then confirm.
 * The first tap never posts anything, so a bump mid-game can't settle a question.
 */
export function ResultCard({ m, className }: { m: Market; className?: string }) {
  const { proposeResult } = useStore();
  const now = useNow();
  const [pick, setPick] = React.useState<Side | "VOID" | null>(null);
  const [reason, setReason] = React.useState(VOID_REASONS[0]);
  const left = resultDue(m) - now;
  const post = () => {
    if (!pick) return;
    proposeResult(m.id, pick, pick === "VOID" ? reason : "");
    toast.success(pick === "VOID" ? "Question cancelled. Everyone is refunded." : `Result posted: ${pick}`, { description: pick === "VOID" ? undefined : "Winners are paid in 30 minutes if nobody challenges it." });
  };
  return (
    <div className={cn("rounded-2xl border-2 border-warn/60 bg-warn-bg p-4", className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-warn">Your result is needed</span>
        <span className={cn("inline-flex items-center gap-1 font-mono tabular", left < 15 * 60_000 ? "font-bold text-live" : "text-label")}><AlarmClock className="h-3.5 w-3.5" />{span(left)} left</span>
      </div>
      <p className="mt-2 font-display text-xl font-bold leading-snug text-balance">{m.question}</p>
      <p className="mt-1 text-sm text-label"><span className="font-mono tabular">{fmt(m.predictors)}</span> viewers and <span className="font-mono tabular">{compactUSDC(pool(m))}</span> are waiting.</p>

      {pick === null ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="yes" className="h-14 rounded-xl text-lg font-extrabold" onClick={() => setPick("YES")}>Yes</Button>
            <Button variant="no" className="h-14 rounded-xl text-lg font-extrabold" onClick={() => setPick("NO")}>No</Button>
          </div>
          <button type="button" onClick={() => setPick("VOID")} className="mt-3 text-sm text-label underline underline-offset-2 hover:text-foreground">Can’t be answered</button>
          <p className="mt-2 text-xs text-muted-foreground">No result by {clock(resultDue(m))}: it is cancelled and everyone is refunded.</p>
        </>
      ) : pick === "VOID" ? (
        <div className="mt-3">
          <p className="text-sm font-semibold">Why can’t it be answered?</p>
          <div className="mt-2 grid gap-1.5" role="radiogroup" aria-label="Reason">
            {VOID_REASONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm", reason === r ? "border-foreground" : "text-label hover:border-input")}>
                <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-full border", reason === r && "border-foreground bg-foreground text-background")}>{reason === r && <Check className="h-3 w-3" strokeWidth={3} />}</span>{r}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <Button variant="destructive" size="lg" onClick={post}>Cancel and refund everyone</Button>
            <Button variant="outline" size="lg" onClick={() => setPick(null)}>Back</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-label">Post <b className={pick === "YES" ? "text-yes" : "text-no"}>{pick}</b> as the result? It can’t be changed. Winners are paid in 30 minutes if nobody challenges it.</p>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <Button variant={pick === "YES" ? "yes" : "no"} size="lg" className="font-extrabold" onClick={post} autoFocus>Post {pick === "YES" ? "Yes" : "No"}</Button>
            <Button variant="outline" size="lg" onClick={() => setPick(null)}>Back</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Posted and finished ───────────────────────── */

export function PostedRow({ m }: { m: Market }) {
  useNow();
  const stage = stageOf(m);
  const ends = challengeEnds(m);
  const paid = paidAt(m);
  const fee = pool(m) * 0.01;
  return (
    <div className="rounded-xl border bg-card px-3.5 py-3">
      <p className="text-sm font-semibold leading-snug">{m.question}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {stage === "challenge" ? <>You posted <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{m.outcome}</b> · final at <span className="tabular text-label">{clock(ends)}</span> · {span(ends - Date.now())} left. Nothing to do.</>
          : stage === "held" ? <>You posted <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{m.outcome}</b> · a viewer challenged it. An admin decides. Nothing to do.</>
          : stage === "paid" ? <>Result <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{m.outcome}</b> · winners paid <span className="tabular">{clock(paid!)}</span> · your fee <span className="font-mono tabular text-label">{fmtUSD2(fee)} USDC</span></>
          : <>{pool(m) === 0 ? "Closed with no answers" : "Cancelled · everyone refunded"}</>}
      </p>
      <StageBar m={m} className="mt-2" />
    </div>
  );
}

function Lane({ title, count, children, empty }: { title: string; count?: number; children: React.ReactNode; empty?: string }) {
  const none = React.Children.count(children) === 0;
  return (
    <section className="min-w-0">
      <h2 className="mb-2.5 flex items-baseline gap-2 font-sans text-sm font-semibold tracking-normal text-label">{title}{count !== undefined && <span className="font-mono text-xs font-normal tabular text-muted-foreground">{count}</span>}</h2>
      <div className="space-y-2.5">{none && empty ? <p className="rounded-xl border border-dashed px-3.5 py-3 text-sm text-muted-foreground">{empty}</p> : children}</div>
    </section>
  );
}

/**
 * The whole board. `rail` stacks the lanes for a narrow column (phone, or the owner's rail on the
 * channel page) with results-to-post first; otherwise it is three lanes side by side.
 */
export function DeckBoard({ handle, rail = false, className }: { handle: string; rail?: boolean; className?: string }) {
  const d = useDeck(handle);
  const [prefill, setPrefill] = React.useState<string | undefined>();
  const [allDone, setAllDone] = React.useState(false);
  const done = allDone ? d.done : d.done.slice(0, 3);

  const ask = <Lane title="Ask"><AskBox handle={handle} prefill={prefill} /></Lane>;
  const open = (
    <Lane title="Open now" count={d.open.length} empty="No question is open.">
      {d.open.map((m) => <OpenCard key={m.id} m={m} onAskAgain={setPrefill} />)}
      {d.open.some((m) => pool(m) > 0) && <p className="px-1 text-xs text-muted-foreground">Asked one wrong? Stop answers, then choose “Can’t be answered”. Everyone is refunded.</p>}
    </Lane>
  );
  const todo = d.todo.map((m) => <ResultCard key={m.id} m={m} />);
  const after = (
    <>
      {d.posted.map((m) => <PostedRow key={m.id} m={m} />)}
      {done.map((m) => <PostedRow key={m.id} m={m} />)}
      {d.done.length > 3 && <button type="button" onClick={() => setAllDone(!allDone)} className="text-sm text-label underline underline-offset-2 hover:text-foreground">{allDone ? "Show fewer" : `Show all ${d.done.length} finished`}</button>}
    </>
  );

  if (rail) {
    return (
      <div className={cn("space-y-5", className)}>
        {d.todo.length > 0 && <Lane title="Post the result" count={d.todo.length}>{todo}</Lane>}
        {ask}
        {open}
        <Lane title="Posted and finished" empty="Results you post show here until winners are paid.">{d.posted.length + d.done.length > 0 ? after : null}</Lane>
      </div>
    );
  }
  return (
    <div className={cn("grid gap-5 md:grid-cols-3", className)}>
      {ask}
      {open}
      <Lane title="Results" count={d.todo.length || undefined} empty="When answers close, you post the result here.">
        {d.todo.length + d.posted.length + d.done.length > 0 ? <>{todo}{after}</> : null}
      </Lane>
    </div>
  );
}

/** Small clock used in the deck header. */
export function DeckClock() {
  const now = useNow();
  return <span className="inline-flex items-center gap-1 font-mono text-sm tabular text-label"><Clock className="h-3.5 w-3.5" />{clock(now)}</span>;
}
