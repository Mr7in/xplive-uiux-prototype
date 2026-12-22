import * as React from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { useRequireAuth } from "@/components/auth";
import { multiplier, pool, type Market, type Side } from "@/data/markets";
import { cn, fmt, fmtUSD2, fmtUSDC, timeLeft } from "@/lib/utils";
import { NETWORK } from "@/lib/chain";
import { useWalletUI } from "@/components/WalletDialogs";
import { PositionSteps, ResolutionBlock, SideText, estimateBack, positionOutcome, useReceipt } from "@/components/trust";

const AMOUNTS = [1, 5, 10, 25, 50];

/** A figure that flashes once and shows its previous value when it changes while visible. */
function Moving({ value, className }: { value: number; className?: string }) {
  const prev = React.useRef(value);
  const [was, setWas] = React.useState<number | null>(null);
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    if (Math.abs(prev.current - value) >= 0.005) {
      setWas(prev.current);
      setN((x) => x + 1);
      prev.current = value;
    }
  }, [value]);
  return (
    <span className={cn("inline-flex flex-col items-end", className)}>
      <span key={n} className={cn("rounded px-1 -mx-1", n > 0 && "flash")}>{fmtUSDC(value)}</span>
      {was !== null && <span className="font-sans text-[11px] font-normal text-muted-foreground">was {fmtUSD2(was)}</span>}
    </span>
  );
}

function SummaryRow({ k, children, strong, indent }: { k: React.ReactNode; children: React.ReactNode; strong?: boolean; indent?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 py-1", indent && "pl-3")}>
      <dt className={cn("text-sm", strong ? "font-semibold" : "text-label")}>{k}</dt>
      <dd className={cn("text-right font-mono text-sm tabular", strong && "font-bold")}>{children}</dd>
    </div>
  );
}

/**
 * The ticket for one question. `embedded` drops the card frame so it can sit inside a timeline card;
 * `initialSide` opens it with a side already picked (the viewer tapped Yes or No on the compact card).
 */
export function PredictPanel({ m, className, embedded, initialSide }: { m: Market; className?: string; embedded?: boolean; initialSide?: Side }) {
  const { user, balance, positions, predict } = useStore();
  const guard = useRequireAuth();
  const receipt = useReceipt();
  const ui = useWalletUI();
  const [side, setSide] = React.useState<Side | null>(initialSide ?? null);
  const [amount, setAmount] = React.useState(10);
  const [custom, setCustom] = React.useState("");
  const [other, setOther] = React.useState(false);
  /** The ticket was open when the question closed: keep it, read-only. */
  const [closedOnTicket, setClosedOnTicket] = React.useState<{ side: Side; amount: number } | null>(null);
  const mine = user ? positions.filter((p) => p.marketId === m.id) : [];
  const open = m.status === "open";
  const secs = m.secondsLeft ?? 0;
  const urgent = open && secs <= 30;
  const tooMuch = amount > balance;
  const back = side ? estimateBack(m, side, amount) : 0;

  // Reset when the panel is reused for another question (not on first mount, which may carry initialSide).
  const firstId = React.useRef(m.id);
  React.useEffect(() => { if (firstId.current !== m.id) { firstId.current = m.id; setSide(null); setClosedOnTicket(null); } }, [m.id]);
  React.useEffect(() => {
    if (!open && side) { setClosedOnTicket({ side, amount }); setSide(null); }
  }, [open, side, amount]);

  const place = () =>
    guard(() => {
      if (!side || tooMuch || amount < 1 || !open) return;
      predict(m.id, side, amount);
      toast(`${side} · ${fmtUSDC(amount)} submitted`, { description: `Your position is being confirmed on ${NETWORK.name}.` });
      setSide(null);
      setCustom("");
    });

  return (
    <section aria-labelledby={`q-${m.id}`} className={cn(!embedded && "rounded-2xl border bg-card p-5", className)}>
      <div className={cn("flex items-start justify-between gap-3", embedded && "pr-8")}>
        <h2 id={`q-${m.id}`} className={cn("font-display font-bold leading-tight text-balance", embedded ? "text-base" : "text-xl")}>{m.question}</h2>
        {open && <span role="timer" aria-live="off" aria-label={`Closes in ${timeLeft(secs)}`} className={cn("shrink-0 font-mono text-sm font-bold tabular", urgent ? "text-warn" : "text-label")}>{timeLeft(secs)}</span>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{m.rule}</p>

      {/* ── Ticket: side, stake, what comes back, confirm ─────────────────── */}
      {open && (
        <div className="mt-4 grid gap-4">
          <div role="radiogroup" aria-label="Pick a side" className="grid grid-cols-2 gap-2">
            {(["YES", "NO"] as Side[]).map((sd) => {
              const on = side === sd;
              const isYes = sd === "YES";
              return (
                <button key={sd} role="radio" aria-checked={on} onClick={() => guard(() => setSide(sd))}
                  className={cn("flex h-12 items-center justify-between rounded-xl border-2 px-3.5 transition",
                    isYes ? (on ? "border-yes-fill bg-yes-fill text-yes-ink" : "border-yes/25 bg-yes-tint text-yes hover:border-yes/60") : on ? "border-no-fill bg-no-fill text-no-ink" : "border-no/25 bg-no-tint text-no hover:border-no/60")}>
                  <span className="font-display text-lg font-extrabold">{isYes ? "Yes" : "No"}</span>
                  <span className="font-mono text-xs tabular">{multiplier(m, sd).toFixed(2)}×</span>
                </button>
              );
            })}
          </div>

          {side ? (
            <>
              <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Stake in USDC">
                {AMOUNTS.map((a) => (
                  <button key={a} aria-pressed={amount === a && !other} onClick={() => { setAmount(a); setCustom(""); setOther(false); }} disabled={a > balance}
                    className={cn("h-10 rounded-lg border font-mono text-sm transition disabled:opacity-35", amount === a && !other ? "border-foreground bg-foreground font-bold text-background" : "hover:border-input")}>{a}</button>
                ))}
                <button aria-pressed={other} onClick={() => setOther(true)} className={cn("h-10 rounded-lg border text-xs transition", other ? "border-foreground" : "text-label hover:border-input")}>Other</button>
              </div>
              {other && (
                <Input autoFocus inputMode="decimal" placeholder="Amount in USDC" value={custom} aria-label="Amount in USDC"
                  onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, "").slice(0, 8); setCustom(v); setAmount(Number(v) || 0); }} />
              )}

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-label">If <SideText side={side} /> wins, you get</span>
                <Moving value={back} className="font-mono text-lg font-bold tabular" />
              </div>

              {tooMuch
                ? <Button size="lg" variant="outline" onClick={() => ui.open("add")}>Add funds · balance {fmtUSD2(balance)}</Button>
                : <Button size="lg" onClick={place} disabled={amount < 1}>{amount > 0 && amount < 1 ? "Minimum 1.00 USDC" : <>Predict {side === "YES" ? "Yes" : "No"} · {fmtUSDC(amount)}</>}</Button>}
              <p className="-mt-1.5 text-center text-xs text-muted-foreground">Estimate until answers close. <Link to="/how-it-works" className="underline underline-offset-2 hover:text-foreground">How payouts work</Link></p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground"><span className="font-mono tabular">{fmt(m.predictors)}</span> in · <span className="font-mono tabular">{fmt(Math.round(pool(m)))}</span> USDC{!user && " · log in to predict"}</p>
          )}
        </div>
      )}

      {/* ── Closed while the ticket was open ─────────────────── */}
      {closedOnTicket && !open && (
        <div className="mt-4 rounded-xl border border-dashed p-3" role="status">
          <dl className="opacity-70">
            <SummaryRow k="Your pick"><SideText side={closedOnTicket.side} /></SummaryRow>
            <SummaryRow k="Stake">{fmtUSDC(closedOnTicket.amount)}</SummaryRow>
          </dl>
          <p className="mt-2 text-sm font-semibold">This question closed before you confirmed. No funds were taken.</p>
          <button type="button" onClick={() => document.getElementById(`result-${m.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="mt-1 inline-block text-sm text-label underline underline-offset-2 hover:text-foreground">{m.status === "awaiting" ? "The result appears below when it is posted" : "See the result"}</button>
        </div>
      )}

      {/* ── Your position: one line each; chain steps only while it is still confirming ── */}
      {mine.length > 0 && (
        <ul className="mt-4 space-y-2 border-t pt-3 text-sm">
          {mine.map((pos) => {
            const o = positionOutcome(m, pos);
            return (
              <li key={pos.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn(o.key === "won" && "font-bold text-neon")}>You: <SideText side={pos.side} /> <span className="font-mono tabular">{fmtUSD2(pos.amount)}</span>{o.back > 0 && <> → <span className="font-mono tabular">{fmtUSD2(o.back)}</span></>}{o.key !== "open" && <> · {o.label.toLowerCase()}</>}</span>
                  <button type="button" onClick={() => receipt.open(pos.id)} className="text-xs text-label underline underline-offset-2 hover:text-foreground">Receipt</button>
                </div>
                {pos.tx !== "confirmed" && <PositionSteps tx={pos.tx} className="mt-1" />}
              </li>
            );
          })}
        </ul>
      )}

      {(m.status === "settled" || m.status === "voided" || m.status === "awaiting") && <div id={`result-${m.id}`}><ResolutionBlock m={m} className="mt-4" /></div>}
    </section>
  );
}
