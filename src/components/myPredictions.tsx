/**
 * "My predictions": the viewer's own positions, grouped by what is happening to their money.
 * Used by the My predictions page (/my-predictions) and the prediction detail page (/predictions/:id).
 * Everything is derived from the store (positions, markets, transfers) via positionOutcome, so the
 * figures here match the channel ticket, the receipt sheet and the wallet ledger.
 * PLACEHOLDER: GET /me/positions (with market state) from the platform API.
 */
import * as React from "react";
import { TxLink } from "@/components/WalletDialogs";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2, Trophy } from "lucide-react";
import { useStore, backToYou, type Position } from "@/lib/store";
import { type Market } from "@/data/markets";
import { streamerByHandle } from "@/data/streamers";
import { positionOutcome, StageBar } from "@/components/trust";
import { at, challengeEnds, clock, closedAt, paidAt, resultDue, settledAt, span, when } from "@/lib/ledger";
import { ChannelAvatar, EmptyState, SideChip } from "@/components/xp";
import { Tabs, PillTabsList, PillTabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { cn, fmtUSD2, fmtUSDC, timeLeft } from "@/lib/utils";

/** "Today 11:21" → "today 11:21" for use mid-sentence. */
const inline = (t: number) => when(t).replace(/^(Today|Yesterday)/, (w) => w.toLowerCase());

export type Group = "active" | "waiting" | "done";
export type Row = { p: Position; m: Market; o: ReturnType<typeof positionOutcome> };

/** Which group a position belongs to. Active = voting open. Waiting = money locked, result or payout pending. Done = money has moved. */
export function groupOf({ p, m, o }: Row): Group {
  if (o.key === "failed") return "done";
  if (o.key === "open" || p.tx === "submitting" || p.tx === "recorded") return m.status === "open" ? "active" : "waiting";
  if (o.key === "awaiting" || o.key === "held" || o.key === "challenge") return "waiting";
  return "done";
}

export const isPaid = (m: Market) => { const t = paidAt(m); return !!t && t <= Date.now(); };

/** Short status for a list row: what happened, in plain words. */
export function statusText({ p, m, o }: Row): { label: string; sub: string; tone?: "neon" | "warn" | "muted" } {
  const creator = streamerByHandle(m.handle)?.name ?? m.handle;
  if (p.tx === "submitting" || p.tx === "recorded") return { label: p.tx === "submitting" ? "Submitting" : "Recorded", sub: "Confirming on Polygon" };
  switch (o.key) {
    case "failed": return { label: "Not placed", sub: "Nothing left your wallet", tone: "muted" };
    case "open": return { label: "Prediction open", sub: `Closes in ${timeLeft(m.secondsLeft ?? 0)}` };
    case "awaiting": return { label: `Waiting for ${creator}'s result`, sub: `Prediction closed ${inline(closedAt(m))} · result due by ${clock(resultDue(m))}` };
    case "challenge": return m.outcome === p.side
      ? { label: "Winning", sub: `Final in ${span(challengeEnds(m) - Date.now())}, if the result stands`, tone: "neon" }
      : { label: "Losing", sub: `Result ${m.outcome} · final in ${span(challengeEnds(m) - Date.now())}`, tone: "muted" };
    case "held": return { label: "Under review", sub: "A challenge is being reviewed", tone: "warn" };
    case "won": return { label: "Won", sub: `Paid to your wallet ${inline(paidAt(m)!)}`, tone: "neon" };
    case "lost": return { label: "Lost", sub: `Result was ${m.outcome}`, tone: "muted" };
    case "refunded": return { label: "Refunded", sub: "Prediction cancelled · stake back in your wallet" };
    default: return { label: o.label, sub: o.line };
  }
}

/** The money figure for a list row. */
function MoneyCell({ p, m, o }: Row) {
  if (o.key === "failed") return <Money v="–" k="" />;
  if (o.key === "open") return <Money v={fmtUSD2(o.back)} k="est. back" />;
  if (o.key === "awaiting") return <Money v={fmtUSD2(o.back)} k="back if right" />;
  if (o.key === "challenge") return m.outcome === p.side ? <Money v={fmtUSD2(o.back)} k="if the result stands" neon /> : <Money v={`−${fmtUSD2(p.amount)}`} k="unless it changes" muted />;
  if (o.key === "held") return <Money v={fmtUSD2(p.amount)} k="stake held" />;
  if (o.key === "won") return <Money v={`+${fmtUSD2(o.back - p.amount)}`} k={`${fmtUSD2(o.back)} back`} neon />;
  if (o.key === "refunded") return <Money v={fmtUSD2(p.amount)} k="returned" />;
  return <Money v={`−${fmtUSD2(p.amount)}`} k="stake" muted />;
}
function Money({ v, k, neon, muted }: { v: string; k: string; neon?: boolean; muted?: boolean }) {
  return (
    <span className="block text-right">
      <span className={cn("block font-mono text-base font-semibold tabular", neon && "text-neon", muted && "text-muted-foreground")}>{v}</span>
      {k && <span className="block text-xs text-muted-foreground">{k}</span>}
    </span>
  );
}

/** One sentence: where the user's money is right now. Shown at the top of the detail page. */
export function whereIsMyMoney({ p, m, o }: Row): string {
  const creator = streamerByHandle(m.handle)?.name ?? m.handle;
  const stake = fmtUSDC(p.amount);
  if (o.key === "failed") return `This prediction was not placed. Your ${stake} never left your wallet.`;
  if (p.tx === "submitting" || p.tx === "recorded") return `Your ${stake} is on its way into the pool. This takes a few seconds.`;
  switch (o.key) {
    case "open": return `Your ${stake} is in the pool until the result. It can't be taken back once placed.`;
    case "awaiting": return `Your ${stake} is locked in the pool. ${creator} posts the result next. If there is no result by ${clock(resultDue(m))}, everyone is refunded.`;
    case "challenge": return m.outcome === p.side
      ? `${creator} posted ${m.outcome}, your pick. ${fmtUSDC(o.back)} is paid to your wallet at ${clock(challengeEnds(m))}, in ${span(challengeEnds(m) - Date.now())}, unless someone challenges the result.`
      : `${creator} posted ${m.outcome}. Your ${stake} goes to the ${m.outcome} side at ${clock(challengeEnds(m))} unless the result is challenged and changed.`;
    case "held": return `Your ${stake} stays in the pool while an admin reviews a challenge. Nobody is paid until they decide.`;
    case "won": return `${fmtUSDC(o.back)} was paid to your xp.live wallet ${inline(paidAt(m)!)}. You can use it or withdraw it.`;
    case "lost": return `The result was ${m.outcome}, so your ${stake} went to the people who picked ${m.outcome}.`;
    case "refunded": return `The prediction was cancelled. Your ${stake} went back to your xp.live wallet.`;
    default: return o.line;
  }
}

export function useMyRows(): Row[] {
  const { positions, markets } = useStore();
  return positions
    .map((p) => ({ p, m: markets.find((x) => x.id === p.marketId)! }))
    .filter((r) => r.m)
    .map((r) => ({ ...r, o: positionOutcome(r.m, r.p) }));
}

/** When the row's last thing happened, for sorting newest first. */
const lastEvent = ({ p, m }: Row) => Math.max(at(p.placedMinsAgo, p.placedAt), m.status === "settled" ? paidAt(m) ?? settledAt(m) : 0, m.status === "voided" ? closedAt(m) : 0);

type View = "active" | "done";

/**
 * My predictions (iteration 16). Rows are grouped by status, so the status is said once and not on every row.
 * A row is the question, your side and one number: what you get if you are right, or what you won or lost.
 * Stake, stream and timeline are on the prediction's own page.
 */
export function MyPredictions({ group, onGroup }: { group: string | null; onGroup: (g: View) => void }) {
  const rows = useMyRows();
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(tick, 1000); return () => window.clearInterval(t); }, []);

  const byTime = (a: Row, b: Row) => lastEvent(b) - lastEvent(a);
  const active = rows.filter((r) => groupOf(r) !== "done").sort(byTime);
  const done = rows.filter((r) => groupOf(r) === "done").sort(byTime);
  const view: View = group === "done" ? "done" : group ? "active" : active.length || !done.length ? "active" : "done";
  const open = active.filter((r) => r.m.status === "open").sort((a, b) => (a.m.secondsLeft ?? 0) - (b.m.secondsLeft ?? 0));
  const settled = active.filter((r) => r.m.status !== "open" && r.o.key === "challenge");
  const waiting = active.filter((r) => !open.includes(r) && !settled.includes(r));

  if (!rows.length) {
    return <EmptyState icon={Trophy} title="No predictions yet" body="Pick Yes or No under any live stream." action={<Button asChild><Link to="/markets">See open predictions</Link></Button>} />;
  }
  return (
    <>
      <Tabs value={view} onValueChange={(v) => onGroup(v as View)} className="mt-5">
        <PillTabsList aria-label="My predictions">
          <PillTabsTrigger value="active">Active</PillTabsTrigger>
          <PillTabsTrigger value="done">Finished</PillTabsTrigger>
        </PillTabsList>
      </Tabs>
      {view === "active" ? (
        active.length ? (
          <div className="mt-8 space-y-8 md:space-y-12">
            <Rows title="Open" note="If you’re right" rows={open} />
            <Rows title="Waiting for result" note={open.length ? undefined : "If you’re right"} rows={waiting} />
            <Rows title="Result is in" rows={settled} />
          </div>
        ) : <EmptyState icon={Trophy} title="No active predictions" />
      ) : done.length ? <div className="mt-6"><Rows rows={done} /></div> : <EmptyState icon={Trophy} title="Nothing finished yet" />}
    </>
  );
}

const COLS = "md:grid md:grid-cols-[minmax(0,1fr)_140px_160px_120px] md:gap-6";

function Rows({ title, note, rows }: { title?: string; note?: string; rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <section aria-label={title}>
      <div className={cn("mb-1 justify-between gap-4 text-sm text-muted-foreground md:border-b md:pb-2", title ? "flex" : "hidden", COLS)}>
        <h2 className="font-sans font-normal tracking-normal md:font-medium md:text-foreground">{title}</h2>
        <span className="hidden md:block">Your pick</span><span className="hidden md:block" />
        <span className={cn("text-right", !note && "max-md:hidden")}>{note ?? (title === "Waiting for result" ? "If you’re right" : "Won or lost")}</span>
      </div>
      <ul className="-mx-2">{rows.map((r) => <PredictionRow key={r.p.id} r={r} />)}</ul>
    </section>
  );
}

/** Only what the group heading does not already say. */
function extra({ p, m, o }: Row): { label: string; tone?: "warn" } | null {
  if (p.tx === "submitting" || p.tx === "recorded") return { label: "confirming" };
  if (o.key === "open") { const s = m.secondsLeft ?? 0; return { label: s < 60 ? `${s} s left` : `${Math.ceil(s / 60)} min left`, tone: s <= 30 ? "warn" : undefined }; }
  if (o.key === "held") return { label: "under review", tone: "warn" };
  if (o.key === "challenge" && m.outcome === p.side) return { label: `paid at ${clock(challengeEnds(m))}` };
  if (o.key === "failed") return { label: "not placed" };
  if (o.key === "refunded") return { label: "refunded" };
  return null;
}

/** Phones: question, side, one number. Desktop has the width, so stream, stake and time get their own columns. */
function PredictionRow({ r }: { r: Row }) {
  const { p, m, o } = r;
  const s = streamerByHandle(m.handle);
  const x = extra(r);
  const won = o.key === "won" || (o.key === "challenge" && m.outcome === p.side);
  const lost = o.key === "lost" || (o.key === "challenge" && m.outcome !== p.side);
  const side = <span className={p.side === "YES" ? "text-yes" : "text-no"}>{p.side === "YES" ? "Yes" : "No"}</span>;
  const time = x?.label ?? (o.key === "awaiting" ? `due by ${clock(resultDue(m))}` : groupOf(r) === "done" ? when(lastEvent(r)) : "");
  return (
    <li>
      <Link to={`/predictions/${p.id}`} className={cn("flex min-h-16 items-center gap-6 rounded-lg px-2 py-3 hover:bg-secondary/60", COLS)}>
        <span className="flex min-w-0 flex-1 items-center gap-4">
          {s && <ChannelAvatar s={s} size={36} ring={false} className="hidden shrink-0 md:block" />}
          <span className="min-w-0">
            <span className="block text-base font-medium leading-6">{m.question}</span>
            <span className="block text-sm leading-5 text-muted-foreground md:hidden">{side}{x && <span className={cn(x.tone === "warn" && "text-warn")}>, {x.label}</span>}</span>
            <span className="hidden text-sm leading-5 text-muted-foreground md:block">{s?.name}</span>
          </span>
        </span>
        <span className="hidden md:block">{side} <span className="font-mono text-sm tabular text-label">{fmtUSD2(p.amount)}</span></span>
        <span className={cn("hidden text-sm text-muted-foreground first-letter:uppercase md:block", x?.tone === "warn" && "text-warn")}>{time}</span>
        <span className={cn("shrink-0 text-right font-mono text-base tabular", won && "text-neon", (lost || o.key === "failed") && "text-muted-foreground")}>
          {o.key === "failed" ? "0.00" : won ? `+${fmtUSD2(o.back - p.amount)}` : lost ? `−${fmtUSD2(p.amount)}` : o.key === "refunded" ? fmtUSD2(p.amount) : fmtUSD2(o.back)}
        </span>
      </Link>
    </li>
  );
}
