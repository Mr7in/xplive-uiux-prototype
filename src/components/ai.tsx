/**
 * AI double-check trustmark (iteration 4b).
 *
 * The creator (or a channel mod) settles each question by hand, because AI can't cover every
 * category yet. Every result is then double-checked by AI against the rule and the evidence clip
 * before xp.live pays anyone. The AI never pays out; the system does, once the check passes.
 *
 * PLACEHOLDER: AI verification service (clip + rule in, match / flag out). Scope and cost still to
 * agree with the CTO.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, PauseCircle } from "lucide-react";
import type { Market } from "@/data/markets";
import { cn } from "@/lib/utils";

/** True while a posted result is waiting on its AI check (payout held). */
export const aiChecking = (m: Market) => m.status === "settled" && m.aiCheck === "checking";
/** The AI couldn't match the result to the rule: payout held until a person reviews it. */
export const aiFlagged = (m: Market) => m.status === "settled" && m.aiCheck === "flagged";

/** The mark: a shield with a check and a small spark. Same shape everywhere, so it reads as one trustmark. */
export function AiMarkIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("h-4 w-4 shrink-0", className)}>
      <path d="M11 2.5 4 5.2v5.6c0 4.6 3 8.6 7 10.2 4-1.6 7-5.6 7-10.2V9" />
      <path d="m7.8 11.6 2.4 2.4 4.6-4.8" />
      <path d="M19 1.5v5M16.5 4h5" strokeWidth={1.7} />
    </svg>
  );
}

/**
 * Iteration 7: production settles without an AI check (creator result > 30-minute challenge period > paid),
 * so the "Checked by AI" trustmark is switched off. The component stays so the check can come back
 * without touching every screen. Only the "held for review" state still renders.
 */
export function AiBadge({ flagged, className, size = "md" }: { checking?: boolean; flagged?: boolean; time?: string; className?: string; size?: "sm" | "md" }) {
  if (!flagged) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-warn/50 bg-warn/10 font-semibold text-warn", size === "sm" ? "px-1.5 py-px text-[11px]" : "px-2 py-0.5 text-xs", className)}>
      <PauseCircle className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} /> Under review
    </span>
  );
}

/** One line at the decision moment: who posts the result and when winners are paid. */
export function TrustStrip({ name, className }: { name: string; className?: string }) {
  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      {name} posts the result. Anyone who answered can challenge it for 30 minutes, then winners are paid.{" "}
      <Link to="/how-it-works" className="text-label underline underline-offset-2 hover:text-foreground">How payouts work</Link>
    </p>
  );
}

/** Progress of the AI check on a freshly posted result (12 s in the demo). */
export function AiCheckProgress({ m, by, className }: { m: Market; by: string; className?: string }) {
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(t); }, []);
  const el = m.settledAt ? (now - m.settledAt) / 1000 : 0;
  const steps = [
    { label: `${by} settled ${m.outcome}`, done: true },
    { label: "AI watching the evidence clip", done: el > 5 || !aiChecking(m) },
    { label: "Matching it to the rule", done: !aiChecking(m) },
    { label: "xp.live pays the winners", done: !!m.paidAt && m.paidAt <= now },
  ];
  const cur = steps.findIndex((s) => !s.done);
  return (
    <ol className={cn("grid gap-1.5 text-sm", className)} aria-label="AI check progress">
      {steps.map((s, i) => (
        <li key={s.label} className={cn("flex items-center gap-2", s.done || i === cur ? "text-foreground" : "text-muted-foreground")} aria-current={i === cur ? "step" : undefined}>
          {s.done ? <Check className="h-3.5 w-3.5 text-neon" strokeWidth={3} /> : i === cur ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="mx-[5px] h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />}
          {s.label}
        </li>
      ))}
    </ol>
  );
}
