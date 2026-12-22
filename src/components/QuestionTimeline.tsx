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
 * PLACEHOLDER: GET /channels/:handle/questions (with stage times) + one realtime event per stage change.
 * The tab dot, the pinned strip in chat and this list must all update from that same event.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Bell, ChevronDown, Clock, Users } from "lucide-react";
import { useStore, type Position } from "@/lib/store";
import { multiplier, pool, type Market, type Side } from "@/data/markets";
import type { Streamer } from "@/data/streamers";
import { challengeEnds, clock, closedAt, paidAt, resultDue, span, stageOf, when, type Stage } from "@/lib/ledger";
import { useRequireAuth } from "@/components/auth";
import { PredictPanel } from "@/components/PredictPanel";
import { ResolutionBlock, SideText, StageBar, TrackRecordLine, positionOutcome } from "@/components/trust";
import { Button } from "@/components/ui/button";
import { cn, compactUSDC, fmt, fmtUSD2, timeLeft } from "@/lib/utils";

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

function Section({ title, count, hint, dot, children }: { title: string; count: number; hint?: string; dot: "live" | "wait" | "posted" | "done"; children: React.ReactNode }) {
  return (
    <section className="relative pl-5">
      {/* The timeline's spine. */}
      <span aria-hidden className="absolute bottom-0 left-[5px] top-2 w-px bg-border" />
      <span aria-hidden className={cn("absolute left-0 top-[5px] h-[11px] w-[11px] rounded-full border-2 border-background",
        dot === "live" ? "bg-lime" : dot === "wait" ? "bg-warn" : dot === "posted" ? "bg-foreground" : "bg-muted-foreground/60")} />
      <h3 className="flex items-baseline gap-2 font-sans text-sm font-semibold tracking-normal">
        {title} <span className="font-mono text-xs font-normal tabular text-muted-foreground">{count}</span>
      </h3>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-2.5 space-y-2 pb-5">{children}</div>
    </section>
  );
}

/** The viewer's own prediction on a question: pick, stake, and what happens to the money. */
function MyLine({ m, p }: { m: Market; p: Position }) {
  const o = positionOutcome(m, p);
  const good = o.key === "won" || (o.key === "challenge" && m.outcome === p.side);
  const text =
    o.key === "open" ? `est. ${fmtUSD2(o.back)} back`
    : o.key === "awaiting" ? `${fmtUSD2(o.back)} back if right`
    : o.key === "challenge" ? (good ? `winning · ${fmtUSD2(o.back)} back if the result stands` : "losing unless the result changes")
    : o.key === "won" ? `won · ${fmtUSD2(o.back)} back to you`
    : o.key === "lost" ? "lost"
    : o.key === "refunded" ? "refunded"
    : o.key === "held" ? "on hold during review"
    : "not placed";
  return (
    <p className={cn("text-xs", good ? "font-semibold text-neon" : "text-label")}>
      You: <SideText side={p.side} /> <span className="font-mono tabular">{fmtUSD2(p.amount)}</span> · {text}
    </p>
  );
}

function useMine(m: Market) {
  const { user, positions } = useStore();
  return user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed") : [];
}

/** An open question. Compact until the viewer picks a side, then the full ticket opens in place. */
function OpenCard({ m, expanded, onExpand }: { m: Market; expanded: Side | "view" | null; onExpand: (v: Side | "view" | null) => void }) {
  const guard = useRequireAuth();
  const mine = useMine(m);
  const secs = m.secondsLeft ?? 0;
  const urgent = secs <= 30;
  if (expanded) {
    return (
      <div className="rounded-2xl border border-foreground/25 bg-card p-4">
        <PredictPanel key={m.id} m={m} embedded initialSide={expanded === "view" ? undefined : expanded} />
        <button type="button" onClick={() => onExpand(null)} className="mt-3 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Show less</button>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border bg-card p-3.5">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => onExpand("view")} className="min-w-0 text-left font-display text-base font-bold leading-snug text-balance hover:underline">{m.question}</button>
        <span role="timer" aria-label={`Closes in ${timeLeft(secs)}`} className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold tabular", urgent ? "bg-warn-bg text-warn" : "bg-secondary")}>
          <Clock className="h-3 w-3" />{timeLeft(secs)}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="font-mono tabular text-label">{compactUSDC(pool(m))}</span>
        <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /><span className="font-mono tabular">{fmt(m.predictors)}</span> in</span>
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {(["YES", "NO"] as Side[]).map((sd) => (
          <button key={sd} type="button" onClick={() => guard(() => onExpand(sd))}
            className={cn("flex h-11 items-center justify-between rounded-xl border px-3 transition-colors",
              sd === "YES" ? "border-yes/25 bg-yes-tint text-yes hover:border-yes/60" : "border-no/25 bg-no-tint text-no hover:border-no/60")}>
            <span className="font-display text-base font-extrabold">{sd === "YES" ? "Yes" : "No"}</span>
            <span className="font-mono text-xs tabular">pays {multiplier(m, sd).toFixed(2)}×</span>
          </button>
        ))}
      </div>
      {mine.length > 0 && <div className="mt-2.5 space-y-0.5 border-t pt-2">{mine.map((p) => <MyLine key={p.id} m={m} p={p} />)}</div>}
    </div>
  );
}

/** A closed question: one line of status, the short progress bar, details on tap. */
function ClosedRow({ m, open, onToggle }: { m: Market; open: boolean; onToggle: () => void }) {
  const mine = useMine(m);
  const stage = stageOf(m);
  const now = Date.now();
  const status =
    stage === "result" ? <>Answers closed {clock(closedAt(m))} · result due by <span className="tabular">{clock(resultDue(m))}</span></>
    : stage === "challenge" ? <>Result <SideText side={m.outcome!} /> · final at <span className="tabular">{clock(challengeEnds(m))}</span> · {span(challengeEnds(m) - now)} left</>
    : stage === "held" ? <>Result <SideText side={m.outcome!} /> · under review, payouts wait</>
    : stage === "paid" ? <>Result <SideText side={m.outcome!} /> · paid {when(paidAt(m)!)}</>
    : <>Cancelled · everyone refunded</>;
  return (
    <div className={cn("rounded-xl border bg-card", open && "border-foreground/25")}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-start gap-3 px-3.5 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-snug">{m.question}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">{status}</span>
          {mine.length > 0 && <span className="mt-1 block space-y-0.5">{mine.map((p) => <MyLine key={p.id} m={m} p={p} />)}</span>}
          <StageBar m={m} className="mt-2" />
        </span>
        <ChevronDown className={cn("mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="space-y-3 border-t px-3.5 py-3">
          {/* Details first. Challenging a result is the last thing on the page, not the first. */}
          <StageBar m={m} labels />
          <p className="text-xs text-muted-foreground">{m.rule}</p>
          <p className="text-xs text-muted-foreground">Pool <span className="font-mono tabular text-label">{compactUSDC(pool(m))}</span> from <span className="font-mono tabular text-label">{fmt(m.predictors)}</span> people</p>
          <ResolutionBlock m={m} />
          {mine.map((p) => (
            <Link key={p.id} to={`/predictions/${p.id}`} className="block text-sm font-semibold underline underline-offset-2">
              Your prediction: every step and transaction
            </Link>
          ))}
          {stage === "challenge" && mine[0] && <Link to={`/predictions/${mine[0].id}`} className="block text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">Think the result is wrong? Challenge it until {clock(challengeEnds(m))}</Link>}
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
  const [ticket, setTicket] = React.useState<{ id: string; v: Side | "view" } | null>(null);
  const [detail, setDetail] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const FIRST = 4;

  if (!t.total) return <>{empty}</>;
  const finished = all ? t.finished : t.finished.slice(0, FIRST);
  const row = (m: Market) => <ClosedRow key={m.id} m={m} open={detail === m.id} onToggle={() => setDetail(detail === m.id ? null : m.id)} />;

  return (
    <div className="rounded-2xl border bg-background p-4">
      {t.open.length > 0 ? (
        <Section title="Open now" count={t.open.length} dot="live">
          {t.open.map((m) => <OpenCard key={m.id} m={m} expanded={ticket?.id === m.id ? ticket.v : null} onExpand={(v) => setTicket(v ? { id: m.id, v } : null)} />)}
        </Section>
      ) : (
        <Section title="Open now" count={0} dot="done">
          <div className="rounded-xl border border-dashed px-3.5 py-3">
            <p className="text-sm text-label">No question is open right now. {s.live ? `${s.name} asks them during the stream.` : `${s.name} is offline.`}</p>
            <Button variant="outline" size="sm" className="mt-2.5" onClick={() => guard(() => /* PLACEHOLDER: notification service */ toast.success(`We’ll tell you when ${s.name} opens a question`, { description: "Preview: no notification is actually sent." }))}><Bell /> Notify me</Button>
          </div>
        </Section>
      )}

      {t.waiting.length > 0 && (
        <Section title="Waiting for the result" count={t.waiting.length} dot="wait" hint={`Answers are closed. ${s.name} posts what happened.`}>
          {t.waiting.map(row)}
        </Section>
      )}

      {t.posted.length > 0 && (
        <Section title="Result posted, not final yet" count={t.posted.length} dot="posted" hint="Winners are paid when the 30-minute challenge period ends.">
          {t.posted.map(row)}
        </Section>
      )}

      {t.finished.length > 0 && (
        <Section title="Finished" count={t.finished.length} dot="done">
          {finished.map(row)}
          {t.finished.length > FIRST && (
            <button type="button" onClick={() => setAll(!all)} className="text-sm text-label underline underline-offset-2 hover:text-foreground">
              {all ? "Show fewer" : `Show all ${t.finished.length}`}
            </button>
          )}
        </Section>
      )}

      <TrackRecordLine handle={s.handle} className="border-t pt-3 text-xs" />
    </div>
  );
}
