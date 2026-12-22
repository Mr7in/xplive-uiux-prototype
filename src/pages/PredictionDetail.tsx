/**
 * /predictions/:id — one of the viewer's predictions: what they picked, where their money is now,
 * and a step-by-step timeline from placing it to the money moving.
 * PLACEHOLDER: GET /me/positions/:id (position + market lifecycle events + related wallet transactions).
 */
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Check, Clock, Loader2, Pause, X } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useStore, backToYou } from "@/lib/store";
import { streamerByHandle } from "@/data/streamers";
import { positionOutcome, PositionSteps, ResolutionBlock, SideText } from "@/components/trust";
import { isPaid, statusText, whereIsMyMoney, groupOf } from "@/components/myPredictions";
import { at, challengeEnds, clock, closedAt, paidAt, resultDue, settledAt, span, stageOf, when } from "@/lib/ledger";
import { ChannelAvatar, EmptyState } from "@/components/xp";
import { TxLink } from "@/components/WalletDialogs";
import { useAuthDialog } from "@/components/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { NETWORK } from "@/lib/chain";
import { cn, fmtUSD2, fmtUSDC, timeLeft } from "@/lib/utils";

type StepState = "done" | "now" | "next" | "hold" | "stop";
type Step = { title: string; body?: React.ReactNode; time?: string; state: StepState; tx?: React.ReactNode };

export default function PredictionDetail() {
  const { id } = useParams();
  const { user, positions, markets, transfers } = useStore();
  const auth = useAuthDialog();
  const [disputing, setDisputing] = React.useState(false);
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(tick, 1000); return () => window.clearInterval(t); }, []);
  usePageMeta("My prediction");

  if (!user) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title="Log in to see your prediction" action={<Button onClick={() => auth.open("signin")}>Log in</Button>} /></div>;
  const p = positions.find((x) => x.id === id);
  const m = p && markets.find((x) => x.id === p.marketId);
  if (!p || !m) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title="We can't find this prediction" body="It may belong to another account." action={<Button asChild variant="outline"><Link to="/markets">My predictions</Link></Button>} /></div>;

  const s = streamerByHandle(m.handle);
  const creator = s?.name ?? m.handle;
  const o = positionOutcome(m, p);
  const row = { p, m, o };
  const st = statusText(row);
  const group = groupOf(row);
  const placed = at(p.placedMinsAgo, p.placedAt);
  // What this pick pays if it wins.
  const ifRight = backToYou(m, p);
  const stage = stageOf(m);
  const pending = p.tx === "submitting" || p.tx === "recorded";
  const moneyTx = transfers.find((t) => t.id === "w-" + p.id || t.id === "r-" + p.id);
  const disputeUntil = m.status === "settled" ? challengeEnds(m) : 0;
  const canDispute = stage === "challenge" && p.tx === "confirmed";
  const testnet = NETWORK.testnet ? " (testnet)" : "";

  /* ── Timeline: placed → voting closes → result → AI check → money moves ── */
  const steps: Step[] = [];
  steps.push(p.tx === "failed"
    ? { title: "Not placed", body: "The transaction didn't go through. Nothing left your wallet.", time: when(placed), state: "stop" }
    : { title: `You picked ${p.side} with ${fmtUSDC(p.amount)}`, body: pending ? <PositionSteps tx={p.tx} /> : `Confirmed on Polygon${testnet}`, time: when(placed), state: pending ? "now" : "done", tx: <TxLink hash={p.txHash} pending={pending} label={`Stake transaction${testnet}`} /> });
  if (p.tx !== "failed") {
    if (m.status === "open") steps.push({ title: "Answers close", body: <>In <span className="font-mono tabular">{timeLeft(m.secondsLeft ?? 0)}</span>. Your estimated return is {fmtUSDC(o.back)} and moves as others join.</>, state: "now" });
    else steps.push({ title: "Answers closed", body: m.status === "voided" ? undefined : `Your return locked at ${fmtUSDC(ifRight)} if ${p.side} wins.`, time: when(closedAt(m)), state: "done" });

    if (m.status === "open") steps.push({ title: `${creator} posts the result`, state: "next" });
    else if (m.status === "awaiting") steps.push({ title: `Waiting for ${creator} to post the result`, body: `No result by ${clock(resultDue(m))}: everyone is refunded.`, state: "now" });
    else if (m.status === "voided") steps.push({ title: "Question cancelled", body: m.voidReason, time: when(closedAt(m)), state: "done" });
    else steps.push({ title: `Result posted: ${m.outcome}`, body: `By ${m.settledByMod ? `${m.settledByMod} (mod)` : creator}. ${m.outcome === p.side ? "That is your pick." : `You picked ${p.side}.`}`, time: when(settledAt(m)), state: "done" });

    // Challenge period: 30 minutes after the result, then the result is final.
    if (m.status === "settled") {
      if (stage === "challenge") steps.push({ title: "Challenge period", body: <>Ends at <span className="tabular text-foreground">{clock(disputeUntil)}</span>, in {span(disputeUntil - Date.now())}. Anyone who answered can challenge the result until then.</>, time: `until ${clock(disputeUntil)}`, state: "now" });
      else if (stage === "held") steps.push({ title: "Challenge under review", body: m.dispute ? `Filed by ${m.dispute.by}. An admin reviews the recording. Payouts wait until they decide.` : "An admin reviews the recording. Payouts wait until they decide.", state: "hold" });
      else steps.push({ title: m.disputeOutcome ? `Challenge ${m.disputeOutcome}, result final` : "Challenge period ended, result final", time: when(disputeUntil), state: "done" });
    } else if (m.status !== "voided") steps.push({ title: "30-minute challenge period", state: "next" });

    // Final step: the money moves.
    if (m.status === "voided") steps.push({ title: `${fmtUSDC(p.amount)} refunded to your wallet`, time: moneyTx ? when(at(moneyTx.minsAgo, moneyTx.at)) : undefined, state: "done", tx: moneyTx && <TxLink hash={moneyTx.txHash} label={`Refund transaction${testnet}`} /> });
    else if (o.key === "won") steps.push({ title: `${fmtUSDC(o.back)} paid to your wallet`, body: <span className="text-neon">+{fmtUSD2(o.back - p.amount)} profit</span>, time: when(paidAt(m)!), state: "done", tx: moneyTx && <TxLink hash={moneyTx.txHash} label={`Payout transaction${testnet}`} /> });
    else if (o.key === "lost") steps.push({ title: "No payout", body: `Your stake went to the people who picked ${m.outcome}.`, state: "stop" });
    else if (o.key === "challenge") steps.push(m.outcome === p.side ? { title: `${fmtUSDC(ifRight)} paid to your wallet`, body: `At ${clock(disputeUntil)}, if the result stands.`, state: "next" } : { title: "No payout", body: `Unless the result is challenged and changed to ${p.side}.`, state: "next" });
    else steps.push({ title: "Money moves", body: `${p.side} wins: ${fmtUSDC(ifRight)} to your wallet. ${p.side === "YES" ? "NO" : "YES"} wins: your stake goes to the winners. Cancelled: full refund.`, state: "next" });
  }

  const headline = o.key === "won" ? `You won ${fmtUSDC(o.back)}` : o.key === "challenge" ? (m.outcome === p.side ? "Winning, if the result stands" : "Losing, unless the result changes") : o.key === "lost" ? "You lost this one" : o.key === "refunded" ? `Refunded ${fmtUSDC(p.amount)}` : st.label;

  return (
    <div className="mx-auto max-w-[960px] px-4 py-8 md:px-8">
      <Link to={`/markets?group=${group}`} className="inline-flex items-center gap-1.5 text-sm text-label hover:text-foreground"><ArrowLeft className="h-4 w-4" /> My predictions</Link>

      <div className="mt-4 flex items-start gap-3">
        {s && <ChannelAvatar s={s} size={44} ring={false} className="shrink-0" />}
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold leading-tight md:text-3xl">{m.question}</h1>
          <p className="mt-1 text-sm text-muted-foreground"><Link to={`/${m.handle}`} className="text-label hover:text-foreground">{creator}</Link> · {m.rule}</p>
        </div>
      </div>

      {/* Status + where the money is: the one thing the viewer came here for. */}
      <Card className={cn("mt-6", (o.key === "won" || (o.key === "challenge" && m.outcome === p.side)) && "border-neon/30", o.key === "held" && "border-warn/40")}>
        <CardContent className="grid gap-5 pt-6 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <p className={cn("font-display text-xl font-bold", o.key === "won" && "text-neon", o.key === "held" && "text-warn")}>{headline}</p>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-label">{whereIsMyMoney(row)}</p>
            {o.key === "challenge" && <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-sm">Final at <span className="font-mono font-bold tabular">{clock(disputeUntil)}</span><span className="text-muted-foreground">· {span(disputeUntil - Date.now())} left</span></p>}
          </div>
          <dl className="grid min-w-[220px] grid-cols-1 gap-y-3 text-sm">
            <Fig k="Your pick"><SideText side={p.side} /></Fig>
            <Fig k="Stake" mono>{fmtUSDC(p.amount)}</Fig>
            {o.key === "open" || o.key === "awaiting" ? <Fig k={o.key === "open" ? "Estimated back" : "Back if right"} mono>{fmtUSDC(o.back)}</Fig>
              : o.key === "challenge" ? <Fig k={o.back ? "Back if the result stands" : "Back to you"} mono>{o.back ? <span className="text-neon">{fmtUSDC(o.back)}</span> : "0.00 USDC"}</Fig>
              : o.key === "won" ? <Fig k="Back to you" mono><span className="text-neon">{fmtUSDC(o.back)}</span></Fig>
              : o.key === "refunded" ? <Fig k="Refunded" mono>{fmtUSDC(p.amount)}</Fig>
              : o.key === "lost" ? <Fig k="Back to you" mono>0.00 USDC</Fig>
              : o.key === "held" ? <Fig k="Back if the result stands" mono>{fmtUSDC(ifRight)}</Fig> : null}
            {(o.key === "won" || o.key === "lost") && <Fig k="Profit" mono><span className={o.key === "won" ? "text-neon" : "text-muted-foreground"}>{o.key === "won" ? `+${fmtUSD2(o.back - p.amount)}` : `−${fmtUSD2(p.amount)}`}</span></Fig>}
          </dl>
        </CardContent>
      </Card>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold">What happened</h2>
        <ol className="mt-4">
          {steps.map((step, i) => <TimelineStep key={i} step={step} last={i === steps.length - 1} />)}
        </ol>
      </section>

      {(m.status === "settled" || m.status === "voided") && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-bold">How it was settled</h2>
          <ResolutionBlock m={m} className="mt-3" />
        </section>
      )}

      {canDispute && (
        <section className="mt-8 rounded-xl border p-4 text-sm">
          <h2 className="font-display text-base font-bold">Think the result is wrong?</h2>
          <p className="mt-1 text-muted-foreground">You can challenge it until <span className="tabular text-foreground">{clock(disputeUntil)}</span>. An admin reviews the stream recording and payouts wait until they decide.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setDisputing(true)}>Challenge this result</Button>
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-2 border-t pt-6">
        <Button asChild variant="outline"><Link to={`/${m.handle}`}>Go to {creator}'s channel</Link></Button>
        <Button asChild variant="ghost"><Link to="/wallet">Wallet</Link></Button>
        <Button asChild variant="ghost"><Link to="/how-it-works">How payouts work</Link></Button>
      </div>

      <Dialog open={disputing} onOpenChange={setDisputing}>
        <DialogContent>
          <DialogHeader><DialogTitle>Challenge this result</DialogTitle><DialogDescription>{m.question} · result {m.outcome}. An admin reviews the stream recording. If you're right, everyone is paid on the corrected result.</DialogDescription></DialogHeader>
          <Textarea placeholder="What happened on stream? Include a timestamp if you can." aria-label="Your reason" />
          <p className="text-xs text-muted-foreground">A challenge holds a 5.00 USDC bond, returned if the result is changed.</p>
          <DialogFooter><Button variant="secondary" onClick={() => setDisputing(false)}>Cancel</Button><Button onClick={() => { setDisputing(false); toast.success("Challenge filed", { description: "We'll reply within 24 hours." }); }}>File challenge</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Fig({ k, children, mono }: { k: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={cn("text-right font-semibold", mono && "font-mono tabular")}>{children}</dd>
    </div>
  );
}

const DOT: Record<StepState, { icon: React.ElementType; cls: string }> = {
  done: { icon: Check, cls: "border-transparent bg-secondary text-foreground" },
  now: { icon: Loader2, cls: "border-neon text-neon" },
  next: { icon: Clock, cls: "border-dashed border-border text-muted-foreground" },
  hold: { icon: Pause, cls: "border-warn text-warn" },
  stop: { icon: X, cls: "border-transparent bg-secondary text-muted-foreground" },
};

function TimelineStep({ step, last }: { step: Step; last: boolean }) {
  const d = DOT[step.state];
  const Icon = d.icon;
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span className={cn("absolute left-[13px] top-8 h-[calc(100%-2rem)] w-px", step.state === "done" ? "bg-border" : "border-l border-dashed border-border")} aria-hidden />}
      <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border", d.cls)}>
        <Icon className={cn("h-3.5 w-3.5", step.state === "now" && "animate-spin")} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className={cn("font-semibold", step.state === "next" && "text-muted-foreground")}>
            {step.title}
            {step.state === "now" && <Badge variant="neon" className="ml-2 align-middle">Now</Badge>}
            {step.state === "hold" && <Badge variant="warning" className="ml-2 align-middle">On hold</Badge>}
          </p>
          {step.time && <p className="text-xs text-muted-foreground">{step.time}</p>}
        </div>
        {step.body && <div className="mt-0.5 text-sm text-muted-foreground">{step.body}</div>}
        {step.tx && <div className="mt-1 text-sm">{step.tx}</div>}
      </div>
    </li>
  );
}
