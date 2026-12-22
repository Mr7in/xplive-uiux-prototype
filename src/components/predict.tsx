/**
 * The viewer's side of predictions (iteration 9, rebuilt from scratch).
 *
 * One card per question, pinned on top of chat. It works like a market card on Polymarket:
 *
 *   the question · time left
 *   [ Yes ×1.55 ]  [ No ×2.53 ]        tap a side
 *   1 · 5 · 10 · 25 · 50               tap a stake
 *   [ Predict Yes · win 15.48 ]        confirm
 *
 * After that the same card only says what your prediction is doing: "Yes 10.00 → 15.48", then
 * "Waiting for result", then "You won 15.48" or "You lost 10.00". There are no tabs, groups or
 * progress bars. A closed question stays on screen only for people who predicted on it, and only
 * until shortly after it is paid; everything older lives under Predictions in the top bar.
 *
 * PLACEHOLDER: GET /channels/:handle/questions + one realtime event per stage change, and
 * POST /predictions. Stake chips only: a custom amount and adding to a prediction are left out here.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useStore, type Position } from "@/lib/store";
import { multiplier, type Market, type Side } from "@/data/markets";
import { challengeEnds, clock, closedAt, paidAt, stageOf } from "@/lib/ledger";
import { useRequireAuth } from "@/components/auth";
import { useWalletUI } from "@/components/WalletDialogs";
import { estimateBack, positionOutcome } from "@/components/trust";
import { Button } from "@/components/ui/button";
import { cn, fmtUSD2, timeLeft } from "@/lib/utils";

const AMOUNTS = [1, 5, 10, 25, 50];
/** How long a paid or cancelled question stays on the channel for the people who predicted on it. */
const LINGER_MS = 10 * 60_000;
const yn = (s: Side) => (s === "YES" ? "Yes" : "No");
const tone = (s: Side) => (s === "YES" ? "text-yes" : "text-no");

function useTick() {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
}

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
export function QuestionCard({ m, className }: { m: Market; className?: string }) {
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

  if (mine.length > 0) {
    return (
      <Link to={`/predictions/${mine[0].id}`} className={cn("block hover:bg-secondary/40", className)}>
        {head}
        <div className="mt-1.5 space-y-0.5">{mine.map((p) => <MyLine key={p.id} m={m} p={p} />)}</div>
      </Link>
    );
  }
  if (!open) return null;

  const tooMuch = amount > balance;
  return (
    <div className={className}>
      {head}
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

/** The questions a viewer should see on a channel right now: open ones, plus their own until paid. */
export function useLiveQuestions(handle: string) {
  const { markets, positions, user } = useStore();
  const now = Date.now();
  const mineIds = new Set(user ? positions.filter((p) => p.tx !== "failed").map((p) => p.marketId) : []);
  const list = markets.filter((m) => {
    if (m.handle !== handle) return false;
    if (m.status === "open") return true;
    if (!mineIds.has(m.id)) return false;
    const st = stageOf(m);
    if (st === "result" || st === "challenge" || st === "held") return true;
    return now - (paidAt(m) ?? closedAt(m)) < LINGER_MS;
  });
  const rank = (m: Market) => (m.status === "open" ? 0 : 1);
  return list.sort((a, b) => rank(a) - rank(b) || (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0) || closedAt(b) - closedAt(a));
}

/** Question cards for the top of chat. Renders nothing when there is nothing to show. */
export function LiveQuestions({ handle }: { handle: string }) {
  useTick();
  const list = useLiveQuestions(handle);
  if (!list.length) return null;
  return <div className="divide-y">{list.map((m) => <QuestionCard key={m.id} m={m} className="px-4 py-3.5" />)}</div>;
}
