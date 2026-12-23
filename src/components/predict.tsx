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
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, X } from "lucide-react";
import { useStore, type Position } from "@/lib/store";
import { multiplier, type Market, type Side } from "@/data/markets";
import { challengeEnds, clock, closedAt, stageOf } from "@/lib/ledger";
import { useRequireAuth } from "@/components/auth";
import { useWalletUI } from "@/components/WalletDialogs";
import { estimateBack, positionOutcome } from "@/components/trust";
import { ChannelAvatar } from "@/components/xp";
import { streamerByHandle } from "@/data/streamers";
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
                Bet {yn(side)} · win <span className="font-mono tabular">{fmtUSD2(estimateBack(m, side, amount))}</span>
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
  if (!open.length && !past.length) return <p className="py-10 text-center text-sm text-muted-foreground">{hideOpen && all.length ? "No earlier bets yet." : "No bets on this stream yet."}</p>;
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
 * The bet dock (iteration 13, "Stream first"). It sits directly under the video on every screen size
 * and is the one place a viewer bets on this stream:
 *
 *   the question · closes in 1:41 · 214 bets
 *   [ Yes  pays ×1.55 ]   [ No  pays ×2.53 ]
 *   5 · 10 · 25 · 50 USDC                 [ Bet Yes · win 15.50 USDC ]
 *
 * Placing a bet turns the dock lime: what was bet, what comes back, when the result is due, with
 * "Bet again" and "See my bets". With no open question it says so and points at streams that have one,
 * so nobody has to hunt. PLACEHOLDER: POST /predictions; the confirmation should wait for the API's OK.
 */
export function BetDock({ handle, className }: { handle: string; className?: string }) {
  const { markets, positions, user, balance, predict } = useStore();
  const guard = useRequireAuth();
  const ui = useWalletUI();
  const [params] = useSearchParams();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  const open = markets.filter((m) => m.handle === handle && m.status === "open").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0));
  const [qid, setQid] = React.useState<string | null>(null);
  const pre = params.get("side");
  const [side, setSide] = React.useState<Side | null>(user && (pre === "yes" || pre === "no") ? (pre === "yes" ? "YES" : "NO") : null);
  const [amount, setAmount] = React.useState(10);
  const [done, setDone] = React.useState<{ side: Side; amount: number; back: number; question: string } | null>(null);
  // Another stream, or a Yes / No link from a list: start clean, with that side picked.
  React.useEffect(() => { setDone(null); setQid(null); setSide(user && (pre === "yes" || pre === "no") ? (pre === "yes" ? "YES" : "NO") : null); }, [handle, pre]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = open.find((x) => x.id === qid) ?? open[0];
  const at = m ? open.indexOf(m) : 0;
  const mineAll = user ? positions.filter((p) => p.tx !== "failed") : [];
  const box = cn("rounded-2xl bg-card p-4 md:p-5", className);

  if (done) {
    return (
      <section aria-label="Bet placed" role="status" className={cn("flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl bg-neon p-4 text-black md:p-5", className)}>
        <CheckCircle2 className="h-10 w-10 shrink-0" strokeWidth={2.2} aria-hidden />
        <div className="min-w-[240px] flex-1">
          <p className="font-display text-xl font-extrabold leading-tight md:text-2xl">Bet placed: {yn(done.side)}, <span className="tabular">{fmtUSD2(done.amount)}</span> USDC</p>
          <p className="mt-0.5 text-[15px] leading-snug">You get <b className="tabular">{fmtUSD2(done.back)}</b> USDC if the answer is {yn(done.side)}. The result comes when the streamer posts it.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setDone(null)} className="h-11 rounded-full px-5 text-sm font-semibold ring-2 ring-inset ring-black hover:bg-black/10">Bet again</button>
          <Link to="/my-predictions" className="grid h-11 place-items-center rounded-full bg-black px-5 text-sm font-semibold text-white hover:bg-black/85">See my bets</Link>
        </div>
      </section>
    );
  }

  if (!m) {
    // Nothing open: show what the viewer still has running here, otherwise say so and point somewhere useful.
    const waiting = markets.filter((x) => x.handle === handle && x.status !== "open" && mineAll.some((p) => p.marketId === x.id) && ["result", "challenge", "held"].includes(stageOf(x))).sort((a, b) => closedAt(b) - closedAt(a))[0];
    if (waiting) {
      return (
        <section aria-label="Your bet on this stream" className={box}>
          <p className="font-display text-lg font-bold leading-snug">{waiting.question}</p>
          <div className="mt-1.5 space-y-0.5">{mineAll.filter((p) => p.marketId === waiting.id).map((p) => <Link key={p.id} to={`/predictions/${p.id}`} className="block hover:underline"><MyLine m={waiting} p={p} /></Link>)}</div>
        </section>
      );
    }
    return (
      <section aria-label="Bets on this stream" className={cn(box, "flex flex-wrap items-center justify-between gap-3")}>
        <p className="text-label">No open bet on this stream right now.</p>
        <Link to="/markets" className="text-sm font-semibold underline underline-offset-4 hover:text-neon">Streams with an open bet</Link>
      </section>
    );
  }

  const secs = m.secondsLeft ?? 0;
  const mine = mineAll.filter((p) => p.marketId === m.id);
  const win = side ? estimateBack(m, side, amount) : 0;
  const place = () => guard(() => {
    if (!side) return;
    if (amount > balance) return ui.open("add");
    predict(m.id, side, amount);
    setDone({ side, amount, back: win, question: m.question });
    setSide(null);
  });
  return (
    <section aria-label="Bet on this stream" className={cn(box, "flex flex-col gap-3.5")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="min-w-0 font-display text-xl font-bold leading-snug text-balance md:text-2xl">{m.question}</h2>
        <p className="whitespace-nowrap text-sm text-label">
          <span role="timer" className={cn("tabular", secs <= 30 && "font-semibold text-warn")}>closes in {timeLeft(secs)}</span> · {m.predictors} bets
          {open.length > 1 && <button type="button" onClick={() => { setQid(open[(at + 1) % open.length].id); setSide(null); }} className="ml-3 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground hover:bg-surface">Next bet · {at + 1} of {open.length}</button>}
        </p>
      </div>
      <div role="radiogroup" aria-label="Pick a side" className="grid grid-cols-2 gap-2.5">
        {(["YES", "NO"] as Side[]).map((sd) => {
          const on = side === sd, yes = sd === "YES";
          return (
            <button key={sd} type="button" role="radio" aria-checked={on} onClick={() => guard(() => setSide(sd))}
              className={cn("flex h-14 items-center justify-between rounded-xl px-4 text-lg font-bold transition-colors md:px-5",
                yes ? (on ? "bg-yes-fill text-yes-ink" : "bg-yes-tint text-yes hover:bg-yes/25") : on ? "bg-no-fill text-no-ink" : "bg-no-tint text-no hover:bg-no/25")}>
              <span>{yn(sd)}</span><span className="text-base font-medium tabular">pays ×{multiplier(m, sd).toFixed(2)}</span>
            </button>
          );
        })}
      </div>
      {side && (
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Stake in USDC" className="flex items-center gap-2">
            {[5, 10, 25, 50].map((a) => (
              <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)}
                className={cn("h-12 w-14 rounded-xl text-base font-semibold tabular transition-colors md:w-[72px]", amount === a ? "bg-foreground text-background" : "bg-secondary hover:bg-surface")}>{a}</button>
            ))}
            <span className="text-sm text-muted-foreground">USDC</span>
          </div>
          <button type="button" onClick={place} className="ml-auto h-12 flex-1 whitespace-nowrap rounded-full bg-neon px-6 text-base font-bold text-black hover:brightness-95 sm:flex-none">
            {amount > balance ? "Add funds to bet" : <>Bet {yn(side)} · win <span className="tabular">{fmtUSD2(win)}</span> USDC</>}
          </button>
        </div>
      )}
      {mine.length > 0 && (
        <div className="space-y-0.5 text-sm">
          {mine.map((p) => <Link key={p.id} to={`/predictions/${p.id}`} className="block hover:underline"><span className="text-muted-foreground">Your bet: </span><MyLine m={m} p={p} className="inline" /></Link>)}
        </div>
      )}
    </section>
  );
}

/**
 * "Open bets right now": one row per open question across all live streams, soonest to close first.
 * The row opens the stream; Yes / No open it with that side already picked in the bet dock.
 * Used on Home (under the hero) and as the whole of /markets.
 */
export function OpenBetsList({ limit, exclude }: { limit?: number; exclude?: string }) {
  const { markets, positions, user } = useStore();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  const open = markets.filter((m) => m.status === "open" && m.handle !== exclude && m.handle !== user?.channel).sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)).slice(0, limit);
  if (!open.length) return <p className="rounded-2xl bg-card p-5 text-label">No open bets this minute. Streams ask new questions all the time, check back shortly.</p>;
  return (
    <ul className="grid gap-2">
      {open.map((m) => {
        const st = streamerByHandle(m.handle);
        const mine = user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed").length : 0;
        const secs = m.secondsLeft ?? 0;
        return (
          <li key={m.id} className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-2xl bg-card p-3.5 sm:grid-cols-[minmax(0,1fr)_auto] md:px-5">
            <Link to={`/${m.handle}`} className="group flex min-w-0 items-center gap-3">
              {st && <ChannelAvatar s={st} size={40} ring={false} />}
              <span className="min-w-0">
                <span className="line-clamp-2 font-display text-[17px] font-bold leading-snug group-hover:underline">{m.question}</span>
                <span className="block truncate text-sm text-label">
                  {st?.name ?? m.handle} · <span className={cn("tabular", secs <= 30 && "text-warn")}>closes in {timeLeft(secs)}</span>{mine > 0 && <> · <span className="text-foreground">you bet</span></>}
                </span>
              </span>
            </Link>
            <div className="grid grid-cols-2 gap-2 sm:w-[280px]">
              <Link to={`/${m.handle}?side=yes`} className="flex h-11 items-center justify-between rounded-xl bg-yes-tint px-3.5 font-bold text-yes hover:bg-yes/25"><span>Yes</span><span className="text-sm font-medium tabular">×{multiplier(m, "YES").toFixed(2)}</span></Link>
              <Link to={`/${m.handle}?side=no`} className="flex h-11 items-center justify-between rounded-xl bg-no-tint px-3.5 font-bold text-no hover:bg-no/25"><span>No</span><span className="text-sm font-medium tabular">×{multiplier(m, "NO").toFixed(2)}</span></Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
