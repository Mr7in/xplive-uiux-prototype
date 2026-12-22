/**
 * The viewer's question card (iteration 10). It is rendered as a message in the chat timeline, see
 * `StreamChat.tsx`; there is no separate questions panel.
 *
 *   the question · time left
 *   [ Yes ×1.55 ]  [ No ×2.53 ]        tap a side
 *   1 · 5 · 10 · 25 · 50               tap a stake
 *   [ Predict Yes · win 15.48 ]        confirm
 *
 * PLACEHOLDER: POST /predictions. Stake chips only: a custom amount and adding to a prediction are left out here.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useStore, type Position } from "@/lib/store";
import { multiplier, type Market, type Side } from "@/data/markets";
import { challengeEnds, clock, closedAt, stageOf } from "@/lib/ledger";
import { useRequireAuth } from "@/components/auth";
import { useWalletUI } from "@/components/WalletDialogs";
import { estimateBack, positionOutcome } from "@/components/trust";
import { Button } from "@/components/ui/button";
import { cn, fmtUSD2, timeLeft } from "@/lib/utils";

const AMOUNTS = [1, 5, 10, 25, 50];
const yn = (s: Side) => (s === "YES" ? "Yes" : "No");
const tone = (s: Side) => (s === "YES" ? "text-yes" : "text-no");

/** What one prediction is doing, as a single short line. */
export function MyLine({ m, p, className }: { m: Market; p: Position; className?: string }) {
  const o = positionOutcome(m, p);
  const n = (v: number) => <span className="font-mono tabular">{fmtUSD2(v)}</span>;
  const pickLine = <><b className={tone(p.side)}>{yn(p.side)}</b> {n(p.amount)} <span className="text-muted-foreground">→</span> {n(o.back || estimateBack(m, p.side, p.amount))}</>;
  const right = m.outcome === p.side;
  return (
    <p className={cn("text-sm", className)}>
      {o.key === "open" ? pickLine
        : o.key === "awaiting" ? <>{pickLine} <span className="text-muted-foreground">· waiting for result</span></>
        : o.key === "held" ? <>{pickLine} <span className="text-warn">· result under review</span></>
        : o.key === "challenge" ? (right
          ? <span className="font-semibold text-neon">You won {n(o.back)} · paid at {clock(challengeEnds(m))}</span>
          : <span className="text-muted-foreground">{yn(m.outcome!)} won · you lost {n(p.amount)}</span>)
        : o.key === "won" ? <span className="font-semibold text-neon">You won {n(o.back)}</span>
        : o.key === "lost" ? <span className="text-muted-foreground">{yn(m.outcome!)} won · you lost {n(p.amount)}</span>
        : o.key === "refunded" ? <span className="text-muted-foreground">Cancelled · {n(p.amount)} refunded</span>
        : <span className="text-muted-foreground">Not placed</span>}
    </p>
  );
}

/** One question. Open: pick a side, pick a stake, confirm. After that: your line. */
/** A viewer can predict on the same question as often as they like, on either side, while it is open. `showMine={false}` leaves their earlier predictions out (chat lists those as their own lines). */
export function QuestionCard({ m, className, showMine = true }: { m: Market; className?: string; showMine?: boolean }) {
  const { user, balance, positions, predict } = useStore();
  const guard = useRequireAuth();
  const ui = useWalletUI();
  const [side, setSide] = React.useState<Side | null>(null);
  const [amount, setAmount] = React.useState(10);
  const mine = user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed") : [];
  const open = m.status === "open";
  const secs = m.secondsLeft ?? 0;
  React.useEffect(() => { if (!open) setSide(null); }, [open]);

  const head = (
    <div className="flex items-start justify-between gap-3">
      <p className="min-w-0 font-display text-base font-bold leading-snug text-balance">{m.question}</p>
      {open && (side
        ? <button type="button" aria-label="Back" onClick={() => setSide(null)} className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        : <span role="timer" aria-label={`Closes in ${timeLeft(secs)}`} className={cn("shrink-0 font-mono text-sm font-bold tabular", secs <= 30 ? "text-warn" : "text-muted-foreground")}>{timeLeft(secs)}</span>)}
    </div>
  );

  const lines = mine.length > 0 && (
    <div className="mt-1.5 space-y-0.5">
      {mine.map((p) => <Link key={p.id} to={`/predictions/${p.id}`} className="block hover:underline"><MyLine m={m} p={p} /></Link>)}
    </div>
  );
  if (!open) return mine.length ? <div className={className}>{head}{lines}</div> : null;

  const tooMuch = amount > balance;
  return (
    <div className={className}>
      {head}
      {showMine && lines}
      {side === null ? (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {(["YES", "NO"] as Side[]).map((sd) => (
            <button key={sd} type="button" onClick={() => guard(() => setSide(sd))}
              className={cn("flex h-11 items-center justify-between rounded-xl border px-3.5 transition-colors",
                sd === "YES" ? "border-yes/25 bg-yes-tint text-yes hover:border-yes/60" : "border-no/25 bg-no-tint text-no hover:border-no/60")}>
              <span className="font-display text-base font-extrabold">{yn(sd)}</span>
              <span className="font-mono text-sm tabular">×{multiplier(m, sd).toFixed(2)}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5" role="group" aria-label="Stake in USDC">
            {AMOUNTS.map((a) => (
              <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)}
                className={cn("h-10 rounded-lg border font-mono text-sm tabular transition-colors", amount === a ? "border-foreground bg-foreground font-bold text-background" : "text-label hover:border-input")}>{a}</button>
            ))}
          </div>
          {tooMuch
            ? <Button size="lg" variant="outline" className="mt-2 w-full" onClick={() => ui.open("add")}>Add funds</Button>
            : (
              <Button size="lg" className="mt-2 w-full" onClick={() => guard(() => { predict(m.id, side, amount); setSide(null); })}>
                Predict {yn(side)} · win <span className="font-mono tabular">{fmtUSD2(estimateBack(m, side, amount))}</span>
              </Button>
            )}
        </>
      )}
    </div>
  );
}

/**
 * The Predictions tab under the video: this stream's questions in one calm list. Open ones can be
 * answered here too; past ones show the result and, if you took part, what happened to your money.
 * PLACEHOLDER: GET /channels/:handle/questions (open + the last N closed).
 */
export function ChannelPredictions({ handle, hideOpen }: { handle: string; hideOpen?: boolean }) {
  const { markets, positions, user } = useStore();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  const all = markets.filter((m) => m.handle === handle);
  const open = hideOpen ? [] : all.filter((m) => m.status === "open").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0));
  const past = all.filter((m) => m.status !== "open").sort((a, b) => closedAt(b) - closedAt(a)).slice(0, 10);
  if (!open.length && !past.length) return <p className="py-10 text-center text-sm text-muted-foreground">{hideOpen && all.length ? "No earlier predictions yet." : "No predictions on this stream yet."}</p>;
  const h = "mb-3 font-sans text-sm font-semibold tracking-normal text-label";
  return (
    <div className="space-y-8">
      {open.length > 0 && (
        <section>
          <h3 className={h}>Open now</h3>
          <div className="grid gap-3 md:grid-cols-2">{open.map((m) => <QuestionCard key={m.id} m={m} className="rounded-2xl border bg-card p-4" />)}</div>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h3 className={h}>Earlier</h3>
          <ul className="divide-y overflow-hidden rounded-xl border">
            {past.map((m) => {
              const st = stageOf(m);
              const mine = user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed") : [];
              const row = (
                <>
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 font-semibold leading-snug">{m.question}</span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {st === "result" ? (mine.length ? null : "Waiting for result") : st === "held" ? "Under review" : st === "void" || !m.outcome ? "Cancelled" : <b className={tone(m.outcome)}>{yn(m.outcome)}</b>}
                    </span>
                  </span>
                  {mine.map((p) => <MyLine key={p.id} m={m} p={p} className="mt-1" />)}
                </>
              );
              return <li key={m.id}>{mine.length ? <Link to={`/predictions/${mine[0].id}`} className="block px-4 py-3 hover:bg-secondary/40">{row}</Link> : <div className="px-4 py-3">{row}</div>}</li>;
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * Phone and tablet: the open questions sit directly under the stream, above chat, so the thing to act
 * on is on the first screen. One question fills the width; several scroll sideways, one swipe each.
 * Renders nothing when no question is open.
 */
export function OpenQuestionsStrip({ handle, className }: { handle: string; className?: string }) {
  const { markets, positions, user } = useStore();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  // Questions you have not answered come first; among those, the one closing soonest.
  const answered = (id: string) => (user && positions.some((p) => p.marketId === id && p.tx !== "failed") ? 1 : 0);
  const open = markets.filter((m) => m.handle === handle && m.status === "open").sort((a, b) => answered(a.id) - answered(b.id) || (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0));
  if (!open.length) return null;
  const many = open.length > 1;
  return (
    <section aria-label="Open predictions" className={cn(many && "-mx-3 flex snap-x snap-mandatory items-start gap-2.5 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0", className)}>
      {open.map((m) => <QuestionCard key={m.id} m={m} className={cn("rounded-2xl border bg-card p-4", many && "w-[86%] shrink-0 snap-center md:w-[calc(50%-5px)]")} />)}
    </section>
  );
}
