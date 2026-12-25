/**
 * Trust layer: receipt sheet, position status steps, resolution block, evidence frame and
 * creator track record. Everything reads from the store + lib/ledger so figures agree everywhere.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { useStore, backToYou, type Position, type PosState } from "@/lib/store";
import { multiplier, type Market, type Side } from "@/data/markets";
import { streamerByHandle } from "@/data/streamers";
import { NETWORK, short } from "@/lib/chain";
import { at, challengeEnds, clock, closedAt, disputeLine, paidAt, resultDue, settledAt, span, stageOf, trackRecord, when, winners, sideCounts } from "@/lib/ledger";
import { durLabel } from "@/lib/autoclip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StreamThumb } from "@/components/xp";
import { TxLink } from "@/components/WalletDialogs";
import { cn, fmt, fmtUSD2, fmtUSDC } from "@/lib/utils";

/* ───────────────────────── Status steps ───────────────────────── */

const STEPS: { key: PosState; label: string }[] = [
  { key: "submitting", label: "Submitting" },
  { key: "recorded", label: "Recorded" },
  { key: "confirmed", label: `Confirmed on Polygon${NETWORK.testnet ? " (testnet)" : ""}` },
];

/** Submitting > Recorded > Confirmed on Polygon (testnet). */
export function PositionSteps({ tx, className }: { tx: PosState; className?: string }) {
  if (tx === "failed") return <p className={cn("text-xs text-coral-soft", className)}>Not placed. The chain didn’t take it, nothing left your balance.</p>;
  const idx = STEPS.findIndex((s) => s.key === tx);
  return (
    <ol className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", className)} aria-label="Transaction status">
      {STEPS.map((s, i) => {
        const done = i < idx || tx === "confirmed";
        const now = i === idx && tx !== "confirmed";
        return (
          <li key={s.key} className={cn("inline-flex items-center gap-1", done ? "text-foreground" : now ? "text-foreground" : "text-muted-foreground")} aria-current={now ? "step" : undefined}>
            {done ? <Check className="h-3 w-3 text-neon" /> : now ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />}
            {s.label}
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── Outcome of a position ───────────────────────── */

/**
 * What a prediction is doing right now, in the viewer's words. Follows the question's stage (lib/ledger stageOf):
 * open > awaiting (waiting for the result) > challenge (result posted, not final yet) > won / lost,
 * with held (a challenge is being reviewed) and refunded on the side.
 */
export function positionOutcome(m: Market, p: Position) {
  const est = backToYou(m, p);
  const stage = stageOf(m);
  if (p.tx === "failed") return { key: "failed", label: "Not placed", back: 0, line: "Nothing left your balance" };
  if (stage === "open") return { key: "open", label: "Prediction open", back: est, line: `Estimated ${fmtUSDC(est)} back if ${p.side} wins` };
  if (stage === "result") return { key: "awaiting", label: "Waiting for the result", back: est, line: `${fmtUSDC(est)} back if ${p.side} wins (locked)` };
  if (stage === "void") return { key: "refunded", label: "Refunded", back: p.amount, line: `${fmtUSDC(p.amount)} returned` };
  if (stage === "held") return { key: "held", label: "Under review", back: est, line: "A challenge is being reviewed. Payouts wait until it is decided." };
  const right = m.outcome === p.side;
  if (stage === "challenge") {
    const until = clock(challengeEnds(m));
    return right
      ? { key: "challenge", label: "Winning", back: est, line: `${fmtUSDC(est)} back if the result stands · final at ${until}` }
      : { key: "challenge", label: "Losing", back: 0, line: `Result ${m.outcome} · can be challenged until ${until}` };
  }
  if (right) return { key: "won", label: "Won", back: est, line: `${fmtUSDC(est)} back to you` };
  return { key: "lost", label: "Lost", back: 0, line: `Result ${m.outcome}` };
}

/* ───────────────────────── Receipt sheet ───────────────────────── */

const ReceiptCtx = React.createContext<{ open: (positionId: string) => void } | null>(null);
export const useReceipt = () => {
  const c = React.useContext(ReceiptCtx);
  if (!c) throw new Error("useReceipt outside ReceiptProvider");
  return c;
};

export function ReceiptProvider({ children }: { children: React.ReactNode }) {
  const [id, setId] = React.useState<string | null>(null);
  const value = React.useMemo(() => ({ open: (pid: string) => setId(pid) }), []);
  return (
    <ReceiptCtx.Provider value={value}>
      {children}
      <Sheet open={!!id} onOpenChange={(o) => !o && setId(null)}>
        <SheetContent side="right" className="w-[440px] max-w-full p-0" aria-describedby={undefined}>
          {id && <Receipt id={id} onNavigate={() => setId(null)} />}
        </SheetContent>
      </Sheet>
    </ReceiptCtx.Provider>
  );
}

function Row({ k, children, mono }: { k: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-sm text-muted-foreground">{k}</dt>
      <dd className={cn("min-w-0 text-right text-sm", mono && "font-mono tabular")}>{children}</dd>
    </div>
  );
}

function CopyHash({ hash }: { hash: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <button type="button" className="inline-flex items-center gap-1 font-mono text-xs text-label hover:text-foreground" onClick={() => { try { navigator.clipboard?.writeText(hash); } catch { /* clipboard blocked */ } setDone(true); toast("Transaction reference copied"); window.setTimeout(() => setDone(false), 1500); }}>
      {short(hash, 10, 8)} {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}<span className="sr-only">Copy</span>
    </button>
  );
}

function Receipt({ id, onNavigate }: { id: string; onNavigate: () => void }) {
  const { positions, markets } = useStore();
  const p = positions.find((x) => x.id === id);
  const m = p && markets.find((x) => x.id === p.marketId);
  if (!p || !m) return <div className="p-6 text-sm text-muted-foreground">This receipt is no longer available.</div>;
  const s = streamerByHandle(m.handle);
  const o = positionOutcome(m, p);
  const placed = at(p.placedMinsAgo, p.placedAt);
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-6 pb-4 pt-6">
        <SheetTitle className="font-display text-xl font-bold">Receipt</SheetTitle>
        <p className="mt-3 font-display text-lg font-semibold leading-snug">{m.question}</p>
        <Link to={`/${m.handle}`} onClick={onNavigate} className="mt-1 inline-block text-sm text-label hover:text-foreground">{s?.name}</Link>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <dl className="divide-y">
          <Row k="Your pick"><SideText side={p.side} /></Row>
          <Row k="Stake" mono>{fmtUSDC(p.amount)}</Row>
          {o.key === "open" || o.key === "awaiting" ? (
            <Row k={o.key === "open" ? "Estimated back" : "Back if you are right"} mono>{fmtUSDC(o.back)}<span className="block font-sans text-xs text-muted-foreground">{o.key === "open" ? "Moves until answers close" : "Locked when answers closed"}</span></Row>
          ) : o.key === "challenge" ? (
            <>
              <Row k="Result"><SideText side={m.outcome!} /> <span className="text-muted-foreground">· not final yet</span></Row>
              <Row k={o.back ? "Back if the result stands" : "Back to you"} mono>{o.back ? <span className="font-bold text-neon">{fmtUSDC(o.back)}</span> : "0.00 USDC"}</Row>
              <Row k="Final at" mono>{clock(challengeEnds(m))}<span className="block font-sans text-xs text-muted-foreground">in {span(challengeEnds(m) - Date.now())}</span></Row>
            </>
          ) : o.key === "won" ? (
            <Row k="Back to you" mono><span className="font-bold text-neon">{fmtUSDC(o.back)}</span><span className="block text-xs text-neon">+{fmtUSD2(o.back - p.amount)} profit</span></Row>
          ) : o.key === "refunded" ? (
            <Row k="Refunded" mono>{fmtUSDC(p.amount)}</Row>
          ) : o.key === "lost" ? (
            <Row k="Back to you" mono>0.00 USDC</Row>
          ) : o.key === "held" ? (
            <Row k="Back if the result stands" mono>{fmtUSDC(o.back)}</Row>
          ) : null}
          <Row k="Placed">{when(placed)}</Row>
          <Row k="Status">{p.tx === "confirmed" ? (o.key === "challenge" ? "Result posted · challenge period" : o.label) : <PositionSteps tx={p.tx} className="justify-end" />}</Row>
          <Row k="Transaction"><span className="flex flex-col items-end gap-1">{p.tx === "failed" ? <span className="text-xs text-muted-foreground">No transaction</span> : <><CopyHash hash={p.txHash} />{p.tx === "confirmed" ? <span onClick={onNavigate}><TxLink hash={p.txHash} label={`View on Polygonscan${NETWORK.testnet ? " (testnet)" : ""}`} className="font-sans" /></span> : <TxLink hash={p.txHash} pending />}</>}</span></Row>
        </dl>
        <StageBar m={m} labels className="mt-5" />
        {(m.status === "settled" || m.status === "voided" || m.status === "awaiting") && <ResolutionBlock m={m} className="mt-4" />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4 text-sm">
        <Link to={`/predictions/${p.id}`} onClick={onNavigate} className="font-semibold text-foreground underline underline-offset-2">See full details</Link>
        <Link to="/how-it-works" onClick={onNavigate} className="text-label underline underline-offset-2 hover:text-foreground">How payouts work</Link>
      </div>
    </div>
  );
}

export function SideText({ side }: { side: Side }) {
  return <span className={cn("font-bold", side === "YES" ? "text-yes" : "text-no")}>{side}</span>;
}

/* ───────────────────────── Evidence frame ───────────────────────── */

/** PLACEHOLDER: evidence clip from the auto-clipper (new results) or a frame (seed results). Production: play the clip from the media CDN. */
export function EvidenceButton({ m }: { m: Market }) {
  const [open, setOpen] = React.useState(false);
  const s = streamerByHandle(m.handle);
  if (!m.clipAt || !s) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-label underline underline-offset-2 hover:text-foreground"><Play className="h-3 w-3" />{m.clip ? `Watch ${durLabel(m.clip.sec)} clip at ${m.clipAt}` : `View frame at ${m.clipAt}`}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Evidence · {m.question}</DialogTitle>
            <DialogDescription>{m.clip
              ? <>Cut from {s.name}’s stream when the result was posted: {durLabel(m.clip.sec)}, {m.clip.start} to {m.clip.end}.</>
              : <>{m.evidence}, at stream time {m.clipAt}.</>}</DialogDescription>
          </DialogHeader>
          <StreamThumb s={{ ...s, live: true }} frame={3} className="rounded-lg">
            <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-0.5 font-mono text-xs text-white">{m.clip ? `${m.clip.start} – ${m.clip.end}` : m.clipAt}</span>
            {m.clip && <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-black/70 text-white"><Play className="h-5 w-5" /></span></span>}
          </StreamThumb>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ───────────────────────── Resolution block ───────────────────────── */

/** Who decided, when, on what, and what happens to the money. One block, used wherever a closed question is shown. */
export function ResolutionBlock({ m, className }: { m: Market; className?: string }) {
  const s = streamerByHandle(m.handle);
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(force, 1000); return () => window.clearInterval(t); }, []);
  const name = s?.name ?? m.handle;
  const by = m.settledByMod ?? name;
  if (m.status === "awaiting") {
    return (
      <div className={cn("rounded-xl border p-4 text-sm", className)}>
        <p className="font-semibold">Waiting for {name} to post the result</p>
        <p className="mt-1 text-muted-foreground">No result by {clock(resultDue(m))}: the question is cancelled and everyone is refunded.</p>
      </div>
    );
  }
  if (m.status === "voided") {
    const empty = m.predictors === 0 || m.yesPool + m.noPool === 0;
    return (
      <div className={cn("rounded-xl border p-4", className)}>
        <dl className="text-sm">
          <Line k="Result"><span className="font-semibold">{empty ? "Closed with no answers" : "Cancelled"}</span></Line>
          {!empty && <Line k="Cancelled by">{name}</Line>}
          <Line k="Reason">{m.voidReason}</Line>
          {!empty && <Line k="Refunds">All {fmt(m.predictors)} stakes returned</Line>}
        </dl>
      </div>
    );
  }
  if (m.status !== "settled") return null;
  const stage = stageOf(m);
  const d = disputeLine(m);
  const paid = paidAt(m);
  const ends = challengeEnds(m);
  return (
    <div className={cn("rounded-xl border p-4", stage === "held" && "border-warn/40", className)}>
      <p className={cn("font-display text-lg font-bold", m.outcome === "YES" ? "text-yes" : "text-no")}>Result: {m.outcome}{stage === "challenge" && <span className="ml-2 align-middle font-sans text-xs font-normal text-muted-foreground">not final yet</span>}</p>
      <dl className="mt-2 text-sm">
        <Line k="Posted by">{by}{m.settledByMod && <span className="text-muted-foreground"> (mod)</span>} <span className="tabular text-muted-foreground">· {clock(settledAt(m))}</span></Line>
        {m.clipAt && <Line k="Evidence"><EvidenceButton m={m} /></Line>}
        <Line k="Challenges">{stage === "challenge" ? <>Open until <span className="tabular">{clock(ends)}</span> · {span(ends - Date.now())} left</> : d.text}</Line>
        <Line k="Payout">{stage === "held" ? "Waits until the challenge is decided" : stage === "challenge" ? <>{fmt(winners(m))} winners are paid at <span className="tabular">{clock(ends)}</span> if nobody challenges</> : <>{fmt(winners(m))} winners paid · <span className="tabular">{clock(paid!)}</span></>}</Line>
      </dl>
    </div>
  );
}

/* ───────────────────────── Stage bar ───────────────────────── */

const STAGE_STEPS = ["Open", "Closed", "Result", "Paid"] as const;
/**
 * The short progress bar shown on every question: Open > Closed > Result > Paid.
 * A condensed version of the "What happened" steps on the prediction page.
 */
export function StageBar({ m, labels = false, className }: { m: Market; labels?: boolean; className?: string }) {
  const stage = stageOf(m);
  if (stage === "void") return labels ? <p className={cn("text-xs text-muted-foreground", className)}>Cancelled · stakes refunded</p> : null;
  // Index of the step that is happening now. Paid = every step done.
  const cur = stage === "open" ? 0 : stage === "result" ? 1 : stage === "paid" ? 4 : 2;
  const text = stage === "open" ? "Prediction open" : stage === "result" ? "Prediction closed · waiting for the result" : stage === "challenge" ? `Result ${m.outcome} · final at ${clock(challengeEnds(m))}` : stage === "held" ? "Result under review" : `Paid ${clock(paidAt(m)!)}`;
  return (
    <div className={className} role="img" aria-label={`Progress: ${text}`}>
      <div className="grid grid-cols-4 gap-1">
        {STAGE_STEPS.map((st, i) => (
          <div key={st} className="min-w-0">
            <div className={cn("h-1 rounded-full", i < cur ? "bg-foreground/70" : i === cur ? (stage === "held" ? "bg-warn" : "bg-lime") : "bg-secondary")} />
            {labels && <p className={cn("mt-1 truncate text-[11px]", i === cur ? "font-semibold text-foreground" : i < cur ? "text-label" : "text-muted-foreground")}>{st}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Line({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-3 py-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/* ───────────────────────── Creator track record ───────────────────────── */

/** PLACEHOLDER: aggregates computed from the creator's settled questions. */
export function useTrackRecord(handle: string) {
  const { markets } = useStore();
  return React.useMemo(() => trackRecord(handle, markets), [handle, markets]);
}

export function TrackRecordLine({ handle, className }: { handle: string; className?: string }) {
  const t = useTrackRecord(handle);
  if (!t.resolved) return <p className={cn("text-sm text-muted-foreground", className)}>No questions settled yet.</p>;
  return (
    <p className={cn("text-sm text-label", className)}>
      <span className="font-mono tabular text-foreground">{t.resolved}</span> questions settled · <span className="font-mono tabular text-foreground">{t.disputesRaised}</span> {t.disputesRaised === 1 ? "challenge" : "challenges"} raised, <span className="font-mono tabular text-foreground">{t.disputesUpheld}</span> upheld{t.medianCloseToPayout > 0 && <> · <span className="whitespace-nowrap">median <span className="font-mono tabular text-foreground">{t.medianCloseToPayout} min</span></span> from close to payout</>}
    </p>
  );
}

export function TrackRecordGrid({ handle }: { handle: string }) {
  const t = useTrackRecord(handle);
  const items = [
    ["Settled", String(t.resolved)],
    ["Challenges", String(t.disputesRaised)],
    ["Upheld", String(t.disputesUpheld)],
    ["Close to payout", t.medianCloseToPayout ? `${t.medianCloseToPayout} min` : "–"],
  ];
  return (
    <dl className="grid grid-cols-4 gap-2">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-lg bg-secondary px-2.5 py-2">
          <dt className="text-[11px] leading-tight text-muted-foreground">{k}</dt>
          <dd className="mt-0.5 font-mono text-sm font-bold tabular">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Estimated back-to-you for a hypothetical stake, including the stake itself in the pool. */
export function estimateBack(m: Pick<Market, "yesPool" | "noPool">, side: Side, amount: number) {
  if (amount <= 0) return 0;
  const after = { yesPool: m.yesPool + (side === "YES" ? amount : 0), noPool: m.noPool + (side === "NO" ? amount : 0) };
  return Math.round(amount * multiplier(after, side) * 100) / 100;
}

export { sideCounts };
