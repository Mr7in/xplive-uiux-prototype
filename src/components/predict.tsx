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
import { ChannelAvatar, ClosingLine, Odds, StreamThumb } from "@/components/xp";
import { streamerByHandle } from "@/data/streamers";
import { Button } from "@/components/ui/button";
import { useMedia } from "@/lib/useMedia";
import { RollingNumber } from "@/components/moments";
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
      <p className="min-w-0 font-display text-base font-semibold leading-snug text-balance">{m.question}</p>
      {open && (side
        ? <button type="button" aria-label="Back" onClick={() => setSide(null)} className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        : <span role="timer" aria-label={`Closes in ${timeLeft(secs)}`} className={cn("shrink-0 font-mono text-sm font-semibold tabular", secs <= 30 ? "text-warn" : "text-muted-foreground")}>{timeLeft(secs)}</span>)}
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
              <span className="font-display text-base font-semibold">{yn(sd)}</span>
              <span className="font-mono text-sm tabular">×{multiplier(m, sd).toFixed(2)}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5" role="group" aria-label="Stake in USDC">
            {AMOUNTS.map((a) => (
              <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)}
                className={cn("h-10 rounded-lg border font-mono text-sm tabular transition-colors", amount === a ? "border-foreground bg-foreground font-semibold text-background" : "text-label hover:border-input")}>{a}</button>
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
          {open.length > 0 && <h3 className={h}>Earlier</h3>}
          <ul className="divide-y border-b">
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
              return <li key={m.id}>{mine.length ? <Link to={`/predictions/${mine[0].id}`} className="block py-3 hover:bg-secondary/40">{row}</Link> : <div className="py-3">{row}</div>}</li>;
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * The prediction dock (iteration 14, "scoreboard"). It is attached to the bottom edge of the video, like the
 * score in a sports broadcast, on the stream page and in the home hero:
 *
 *   ▔▔▔▔▔▔▔▔▔▔▔▔ the closing line, draining ▔▔▔▔▔
 *   the question                   [ Yes ×1.55 ] [ No ×2.53 ]
 *   Closes in 1:41 · 214 predictions
 *   5 · 10 · 25 · 50 USDC          [ Predict Yes · win 15.50 USDC ]     (after picking a side)
 *
 * Making a prediction turns the line lime: what was prediction, what comes back, when the result is due, with
 * "Predict again" and "See my predictions". With no open question it says so and points at streams that have one,
 * so nobody has to hunt. PLACEHOLDER: POST /predictions; the confirmation should wait for the API's OK.
 */
export function PredictionDock({ handle, className }: { handle: string; className?: string }) {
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
  const box = cn("bg-card", className);
  const pad = "px-4 py-4 md:px-5";

  if (done) {
    return (
      <section aria-label="Prediction placed" role="status" className={box}>
        <span aria-hidden className="block h-[3px] bg-lime" />
        <div className={cn(pad, "flex flex-wrap items-center gap-x-4 gap-y-3")}>
          <CheckCircle2 className="h-8 w-8 shrink-0 text-neon" strokeWidth={1.5} aria-hidden />
          <div className="min-w-[220px] flex-1">
            <p className="font-display text-xl font-semibold leading-7 text-neon">Prediction placed: {yn(done.side)}, <span className="font-mono tabular">{fmtUSD2(done.amount)}</span> USDC</p>
            <p className="text-sm leading-5 text-label"><span className="font-mono tabular text-foreground">{fmtUSD2(done.back)}</span> USDC back if it’s {yn(done.side)}. The streamer posts the result.</p>
          </div>
          <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button variant="outline" onClick={() => setDone(null)}>Predict again</Button>
            <Button asChild variant="secondary"><Link to="/my-predictions">My predictions</Link></Button>
          </div>
        </div>
      </section>
    );
  }

  if (!m) {
    // Nothing open: show what the viewer still has running here, otherwise say so and point somewhere useful.
    const waiting = markets.filter((x) => x.handle === handle && x.status !== "open" && mineAll.some((p) => p.marketId === x.id) && ["result", "challenge", "held"].includes(stageOf(x))).sort((a, b) => closedAt(b) - closedAt(a))[0];
    if (waiting) {
      return (
        <section aria-label="Your prediction on this stream" className={cn(box, pad)}>
          <p className="font-display text-lg font-semibold leading-snug">{waiting.question}</p>
          <div className="mt-1.5 space-y-0.5">{mineAll.filter((p) => p.marketId === waiting.id).map((p) => <Link key={p.id} to={`/predictions/${p.id}`} className="block hover:underline"><MyLine m={waiting} p={p} /></Link>)}</div>
        </section>
      );
    }
    return (
      <section aria-label="Predictions on this stream" className={cn(box, pad, "flex flex-wrap items-center justify-between gap-3 text-sm")}>
        <p className="text-label">No open prediction on this stream</p>
        <Link to="/markets" className="font-medium underline underline-offset-4 hover:text-label">See open predictions</Link>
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
    <section aria-label="Prediction on this stream" className={box}>
      <ClosingLine m={m} />
      <div className={cn(pad, "space-y-3")}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="min-w-[220px] flex-1">
            <h2 className="font-display text-lg font-semibold leading-6 text-balance md:text-xl md:leading-7">{m.question}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm leading-5 text-label">
              <span role="timer" className={cn(secs <= 30 && "text-warn")}>Closes in <span className="font-mono tabular">{timeLeft(secs)}</span></span>
              {open.length > 1 && <><span aria-hidden>·</span><button type="button" onClick={() => { setQid(open[(at + 1) % open.length].id); setSide(null); }} className="font-medium text-foreground underline-offset-4 hover:underline">Next ({at + 1} of {open.length})</button></>}
            </p>
          </div>
          <div role="radiogroup" aria-label="Pick a side" className="grid w-full grid-cols-2 gap-2 sm:w-[344px]">
            {(["YES", "NO"] as Side[]).map((sd) => {
              const on = side === sd, yes = sd === "YES";
              return (
                <button key={sd} type="button" role="radio" aria-checked={on} onClick={() => guard(() => setSide(sd))}
                  className={cn("flex h-12 items-center justify-between rounded-lg px-4 text-base font-semibold transition-[background-color,transform] active:scale-[0.98]",
                    yes ? (on ? "bg-yes-fill text-yes-ink" : "bg-yes-tint text-yes hover:bg-yes/25") : on ? "bg-no-fill text-no-ink" : "bg-no-tint text-no hover:bg-no/25")}>
                  <span>{yn(sd)}</span><span className="text-sm font-normal">pays <Odds m={m} side={sd} /></span>
                </button>
              );
            })}
          </div>
        </div>
        {side && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-3">
            <div role="group" aria-label="Stake in USDC" className="flex items-center gap-2 max-sm:w-full">
              {[5, 10, 25, 50].map((a) => (
                <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)}
                  className={cn("h-11 w-14 rounded-lg font-mono text-sm tabular transition-colors max-sm:flex-1", amount === a ? "bg-foreground text-background" : "bg-secondary hover:bg-accent")}>{a}</button>
              ))}
              <span className="text-sm text-muted-foreground">USDC</span>
            </div>
            <Button size="lg" onClick={place} className="w-full px-4 sm:w-[344px]">
              {amount > balance ? "Add funds to predict" : <>Predict {yn(side)}, win <RollingNumber value={fmtUSD2(win)} /> USDC</>}
            </Button>
          </div>
        )}
        {mine.length > 0 && (
          <div className="space-y-1 text-sm">
            {mine.map((p) => <Link key={p.id} to={`/predictions/${p.id}`} className="block hover:underline"><span className="text-muted-foreground">Your prediction: </span><MyLine m={m} p={p} className="inline" /></Link>)}
          </div>
        )}
      </div>
    </section>
  );
}

/** Time left, in words you can read at a glance. Seconds only show in the last minute. */
const soon = (secs: number) => (secs < 60 ? `${secs} s` : `${Math.ceil(secs / 60)} min`);

/**
 * Open predictions, soonest to close first. Desktop shows the stream picture; on phones a row is only the question and the time left (iteration 16):
 * the stream, the odds and Yes / No are one tap away, on the stream itself.
 * `only` limits it to some channels (category page).
 */
export function OpenPredictionsList({ limit, only }: { limit?: number; only?: string[] }) {
  const wide = useMedia("(min-width: 768px)");
  const { markets, user } = useStore();
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  const open = markets.filter((m) => m.status === "open" && (!only || only.includes(m.handle)) && m.handle !== user?.channel).sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)).slice(0, limit);
  if (!open.length) return <p className="py-4 text-label">No open predictions right now</p>;
  if (wide) {
    return (
      <ul className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
        {open.map((m) => {
          const st = streamerByHandle(m.handle);
          const secs = m.secondsLeft ?? 0;
          return st && (
            <li key={m.id}>
              <Link to={`/${m.handle}`} className="group block">
                <StreamThumb s={st} className="rounded-lg ring-1 ring-transparent transition-shadow group-hover:ring-foreground/40">
                  <span className={cn("absolute bottom-3 right-2 rounded-sm bg-black/80 px-2 py-0.5 text-xs tabular text-white", secs <= 30 && "text-warn")}><span className="sr-only">Closes in </span>{soon(secs)}</span>
                  <ClosingLine m={m} className="absolute inset-x-0 bottom-0 bg-black/60 [&>span]:bg-white" />
                </StreamThumb>
                <span className="mt-3 line-clamp-2 font-medium leading-6 group-hover:underline">{m.question}</span>
                <span className="block text-sm leading-5 text-muted-foreground">{st.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul className="-mx-2">
      {open.map((m) => {
        const st = streamerByHandle(m.handle);
        const secs = m.secondsLeft ?? 0;
        return (
          <li key={m.id}>
            <Link to={`/${m.handle}`} className="flex min-h-16 items-center gap-4 rounded-lg px-2 py-3 hover:bg-secondary/60">
              {st && <ChannelAvatar s={st} size={36} ring={false} />}
              <span className="min-w-0 flex-1 text-base font-medium leading-6">{m.question}</span>
              <span className={cn("shrink-0 text-sm tabular text-muted-foreground", secs <= 30 && "text-warn")}><span className="sr-only">Closes in </span>{soon(secs)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
