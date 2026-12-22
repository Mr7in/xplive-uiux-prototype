/**
 * The channel's questions as one timeline (iteration 7).
 *
 * Replaces the separate "Live question" and "Past questions" tabs. Every question the creator asked
 * sits in one list, newest stage first, so a viewer always knows what is open now, what is waiting,
 * what is not final yet and what is finished:
 *
 *   Open now                 answers open, countdown, pool, people in, what each side pays
 *   Waiting for the result   answers closed, the creator posts the result next
 *   Result posted            not final for 30 minutes (challenge period), then winners are paid
 *   Finished                 paid or cancelled
 *
 * Several questions can be open at once; each is its own card. The viewer's own prediction is shown
 * on the question it belongs to, with what it pays and when the money moves.
 *
 * Iteration 8 (declutter): three groups only. Open, Waiting (closed, money not moved yet) and
 * Finished (folded away). A row is the question plus one short status on the right; the viewer's own
 * prediction is the only second line. Everything else is behind a tap.
 *
 * PLACEHOLDER: GET /channels/:handle/questions (with stage times) + one realtime event per stage change.
 * The tab dot, the pinned strip in chat and this list must all update from that same event.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Bell, ChevronDown, X } from "lucide-react";
import { useStore, type Position } from "@/lib/store";
import { multiplier, pool, type Market, type Side } from "@/data/markets";
import type { Streamer } from "@/data/streamers";
import { challengeEnds, clock, closedAt, resultDue, stageOf, type Stage } from "@/lib/ledger";
import { useRequireAuth } from "@/components/auth";
import { PredictPanel } from "@/components/PredictPanel";
import { ResolutionBlock, StageBar, positionOutcome } from "@/components/trust";
import { Button } from "@/components/ui/button";
import { cn, fmt, fmtUSD2, timeLeft } from "@/lib/utils";

/** Re-render once a second so countdowns and "27 min left" stay true. */
function useTick() {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
}

/** The channel's questions grouped by stage, each group in the order a viewer cares about. */
export function useChannelTimeline(handle: string) {
  const { markets } = useStore();
  const mine = markets.filter((m) => m.handle === handle);
  const by = (st: Stage[]) => mine.filter((m) => st.includes(stageOf(m)));
  return {
    open: by(["open"]).sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)),
    waiting: by(["result"]).sort((a, b) => closedAt(b) - closedAt(a)),
    posted: by(["challenge", "held"]).sort((a, b) => challengeEnds(a) - challengeEnds(b)),
    finished: by(["paid", "void"]).sort((a, b) => closedAt(b) - closedAt(a)),
    total: mine.length,
  };
}

/* ───────────────────────── Pieces ───────────────────────── */

const yn = (sd: Side) => (sd === "YES" ? "Yes" : "No");
function Pick({ side }: { side: Side }) {
  return <b className={side === "YES" ? "text-yes" : "text-no"}>{yn(side)}</b>;
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 flex items-baseline gap-2 font-sans text-sm font-semibold tracking-normal text-label">
        {title} <span className="font-mono text-xs font-normal tabular text-muted-foreground">{count}</span>
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/** The viewer's own prediction on a question, in a few words: pick, stake, what comes back. */
function MyLine({ m, p }: { m: Market; p: Position }) {
  const o = positionOutcome(m, p);
  const winning = o.key === "challenge" && m.outcome === p.side;
  const good = o.key === "won" || winning;
  const amt = (n: number) => <span className="font-mono tabular">{fmtUSD2(n)}</span>;
  return (
    <p className={cn("text-xs", good ? "font-semibold text-neon" : "text-label")}>
      {o.key === "open" || o.key === "awaiting" || winning ? <>You: <Pick side={p.side} /> {amt(p.amount)} → {amt(o.back)}</>
        : o.key === "won" ? <>You won {amt(o.back)}</>
        : o.key === "lost" || o.key === "challenge" ? <>You: <Pick side={p.side} /> {amt(p.amount)} · {o.key === "lost" ? "lost" : "losing"}</>
        : o.key === "refunded" ? <>Refunded {amt(p.amount)}</>
        : o.key === "held" ? <>You: <Pick side={p.side} /> {amt(p.amount)} · on hold</>
        : "Not placed"}
    </p>
  );
}

function useMine(m: Market) {
  const { user, positions } = useStore();
  return user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed") : [];
}

/** An open question: the question, the clock, two buttons. Picking a side opens the ticket in place. */
function OpenCard({ m, expanded, onExpand }: { m: Market; expanded: Side | null; onExpand: (v: Side | null) => void }) {
  const guard = useRequireAuth();
  const mine = useMine(m);
  const secs = m.secondsLeft ?? 0;
  if (expanded) {
    return (
      <div className="relative rounded-2xl border border-foreground/25 bg-card p-4">
        <button type="button" aria-label="Close" onClick={() => onExpand(null)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        <PredictPanel key={m.id} m={m} embedded initialSide={expanded} />
      </div>
    );
  }
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-display text-base font-bold leading-snug text-balance">{m.question}</p>
        <span role="timer" aria-label={`Closes in ${timeLeft(secs)}`} className={cn("shrink-0 font-mono text-sm font-bold tabular", secs <= 30 ? "text-warn" : "text-label")}>{timeLeft(secs)}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["YES", "NO"] as Side[]).map((sd) => (
          <button key={sd} type="button" onClick={() => guard(() => onExpand(sd))}
            className={cn("flex h-11 items-center justify-between rounded-xl border px-3 transition-colors",
              sd === "YES" ? "border-yes/25 bg-yes-tint text-yes hover:border-yes/60" : "border-no/25 bg-no-tint text-no hover:border-no/60")}>
            <span className="font-display text-base font-extrabold">{yn(sd)}</span>
            <span className="font-mono text-xs tabular">{multiplier(m, sd).toFixed(2)}×</span>
          </button>
        ))}
      </div>
      <div className="mt-2.5 space-y-0.5">
        {mine.length > 0
          ? mine.map((p) => <MyLine key={p.id} m={m} p={p} />)
          : <p className="text-xs text-muted-foreground"><span className="font-mono tabular">{fmt(m.predictors)}</span> in · <span className="font-mono tabular">{fmt(Math.round(pool(m)))}</span> USDC</p>}
      </div>
    </div>
  );
}

/** A closed question: the question, one short status, the viewer's line. Details on tap. */
function ClosedRow({ m, open, onToggle }: { m: Market; open: boolean; onToggle: () => void }) {
  const mine = useMine(m);
  const stage = stageOf(m);
  const done = stage === "paid" || stage === "void";
  const status =
    stage === "result" ? <>Result by <span className="tabular">{clock(resultDue(m))}</span></>
    : stage === "challenge" ? <><Pick side={m.outcome!} /> · final <span className="tabular">{clock(challengeEnds(m))}</span></>
    : stage === "held" ? <span className="text-warn">Under review</span>
    : stage === "paid" ? <Pick side={m.outcome!} />
    : <>Cancelled</>;
  return (
    <div className={cn("rounded-xl border bg-card", open && "border-foreground/25")}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="block w-full px-3.5 py-3 text-left">
        <span className="flex items-baseline gap-3">
          <span className={cn("min-w-0 flex-1 text-sm leading-snug", done ? "text-label" : "font-semibold")}>{m.question}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{status}</span>
        </span>
        {mine.length > 0 && <span className="mt-1 block space-y-0.5">{mine.map((p) => <MyLine key={p.id} m={m} p={p} />)}</span>}
      </button>
      {open && (
        <div className="space-y-3 border-t px-3.5 py-3">
          {/* Details first. Challenging a result is the last thing here, not the first. */}
          <StageBar m={m} labels />
          <p className="text-xs text-muted-foreground">{m.rule}</p>
          <ResolutionBlock m={m} />
          {mine[0] && <Link to={`/predictions/${mine[0].id}`} className="block text-sm underline underline-offset-2">{stage === "challenge" ? "Your prediction, or challenge the result" : "Your prediction"}</Link>}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── The timeline ───────────────────────── */

export function QuestionTimeline({ s, empty }: { s: Streamer; empty?: React.ReactNode }) {
  useTick();
  const t = useChannelTimeline(s.handle);
  const guard = useRequireAuth();
  // Which open question has its ticket open, and with which side picked.
  const [ticket, setTicket] = React.useState<{ id: string; v: Side } | null>(null);
  const [detail, setDetail] = React.useState<string | null>(null);
  const [showDone, setShowDone] = React.useState(false);

  if (!t.total) return <>{empty}</>;
  const waiting = [...t.posted, ...t.waiting];
  const row = (m: Market) => <ClosedRow key={m.id} m={m} open={detail === m.id} onToggle={() => setDetail(detail === m.id ? null : m.id)} />;

  return (
    <div className="space-y-6">
      {t.open.length > 0 ? (
        <Group title="Open" count={t.open.length}>
          {t.open.map((m) => <OpenCard key={m.id} m={m} expanded={ticket?.id === m.id ? ticket.v : null} onExpand={(v) => setTicket(v ? { id: m.id, v } : null)} />)}
        </Group>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-3">
          <p className="text-sm text-label">No open question</p>
          <Button variant="outline" size="sm" onClick={() => guard(() => /* PLACEHOLDER: notification service */ toast.success(`We’ll tell you when ${s.name} asks one`))}><Bell /> Notify me</Button>
        </div>
      )}

      {waiting.length > 0 && <Group title="Waiting" count={waiting.length}>{waiting.map(row)}</Group>}

      {t.finished.length > 0 && (
        <section>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)} className="flex items-center gap-2 text-sm font-semibold text-label hover:text-foreground">
            Finished <span className="font-mono text-xs font-normal tabular text-muted-foreground">{t.finished.length}</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", showDone && "rotate-180")} />
          </button>
          {showDone && <div className="mt-2.5 space-y-2">{t.finished.map(row)}</div>}
        </section>
      )}
    </div>
  );
}
