/**
 * "My predictions": the viewer's own positions, grouped by what is happening to their money.
 * Used by the Predictions page (/markets, logged in) and the prediction detail page (/predictions/:id).
 * Everything is derived from the store (positions, markets, transfers) via positionOutcome, so the
 * figures here match the channel ticket, the receipt sheet and the wallet ledger.
 * PLACEHOLDER: GET /me/positions (with market state) from the platform API.
 */
import * as React from "react";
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
    case "open": return { label: "Answers open", sub: `Closes in ${timeLeft(m.secondsLeft ?? 0)}` };
    case "awaiting": return { label: `Waiting for ${creator}'s result`, sub: `Answers closed ${inline(closedAt(m))} · result due by ${clock(resultDue(m))}` };
    case "challenge": return m.outcome === p.side
      ? { label: "Winning", sub: `Final in ${span(challengeEnds(m) - Date.now())}, if the result stands`, tone: "neon" }
      : { label: "Losing", sub: `Result ${m.outcome} · final in ${span(challengeEnds(m) - Date.now())}`, tone: "muted" };
    case "held": return { label: "Under review", sub: "A challenge is being reviewed", tone: "warn" };
    case "won": return { label: "Won", sub: `Paid to your wallet ${inline(paidAt(m)!)}`, tone: "neon" };
    case "lost": return { label: "Lost", sub: `Result was ${m.outcome}`, tone: "muted" };
    case "refunded": return { label: "Refunded", sub: "Question voided · stake back in your wallet" };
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
      <span className={cn("block font-mono text-base font-bold tabular", neon && "text-neon", muted && "text-muted-foreground")}>{v}</span>
      {k && <span className="block text-xs text-muted-foreground">{k}</span>}
    </span>
  );
}

/** One sentence: where the user's money is right now. Shown at the top of the detail page. */
export function whereIsMyMoney({ p, m, o }: Row): string {
  const creator = streamerByHandle(m.handle)?.name ?? m.handle;
  const stake = fmtUSDC(p.amount);
  if (o.key === "failed") return `This prediction was not placed. Your ${stake} never left your wallet.`;
  if (p.tx === "submitting" || p.tx === "recorded") return `Your ${stake} is on its way into the question's pool. This takes a few seconds.`;
  switch (o.key) {
    case "open": return `Your ${stake} is in the question's pool until the result. It can't be taken back once placed.`;
    case "awaiting": return `Your ${stake} is locked in the pool. ${creator} posts the result next. If there is no result by ${clock(resultDue(m))}, everyone is refunded.`;
    case "challenge": return m.outcome === p.side
      ? `${creator} posted ${m.outcome}, your pick. ${fmtUSDC(o.back)} is paid to your wallet at ${clock(challengeEnds(m))}, in ${span(challengeEnds(m) - Date.now())}, unless someone challenges the result.`
      : `${creator} posted ${m.outcome}. Your ${stake} goes to the ${m.outcome} side at ${clock(challengeEnds(m))} unless the result is challenged and changed.`;
    case "held": return `Your ${stake} stays in the pool while an admin reviews a challenge. Nobody is paid until they decide.`;
    case "won": return `${fmtUSDC(o.back)} was paid to your xp.live wallet ${inline(paidAt(m)!)}. You can use it or withdraw it.`;
    case "lost": return `The result was ${m.outcome}, so your ${stake} went to the people who picked ${m.outcome}.`;
    case "refunded": return `The question was voided. Your ${stake} went back to your xp.live wallet.`;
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

const GROUPS: { v: Group; label: string; empty: string }[] = [
  { v: "active", label: "Open", empty: "No predictions on open questions. Find a live question and make your pick." },
  { v: "waiting", label: "Waiting", empty: "Nothing waiting. Predictions show here between answers closing and your money moving." },
  { v: "done", label: "Done", empty: "No finished predictions yet." },
];
const DONE_FILTERS = [["all", "All"], ["won", "Won"], ["lost", "Lost"], ["refunded", "Refunded"]] as const;

/** Logged-in view of the Predictions page. */
export function MyPredictions({ group, onGroup, onBrowse }: { group: Group | null; onGroup: (g: Group) => void; onBrowse: () => void }) {
  const { balance } = useStore();
  const rows = useMyRows();
  const [doneFilter, setDoneFilter] = React.useState<string>("all");
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = window.setInterval(tick, 1000); return () => window.clearInterval(t); }, []);

  const by = (g: Group) => rows.filter((r) => groupOf(r) === g).sort((a, b) => g === "active" ? (a.m.secondsLeft ?? 0) - (b.m.secondsLeft ?? 0) : lastEvent(b) - lastEvent(a));
  const active = by("active"), waiting = by("waiting"), done = by("done");
  const current: Group = group ?? (active.length ? "active" : waiting.length ? "waiting" : "done");
  const list = { active, waiting, done }[current].filter((r) => current !== "done" || doneFilter === "all" || r.o.key === doneFilter);

  const inPlay = active.reduce((a, r) => a + (r.p.tx === "failed" ? 0 : r.p.amount), 0);
  const locked = waiting.reduce((a, r) => a + r.p.amount, 0);
  const settled = done.filter((r) => r.o.key === "won" || r.o.key === "lost");
  const won = settled.filter((r) => r.o.key === "won");
  const net = settled.reduce((a, r) => a + (r.o.key === "won" ? backToYou(r.m, r.p) - r.p.amount : -r.p.amount), 0);

  return (
    <>
      {/* Where your money is: one strip, four places. PLACEHOLDER: wallet balance + position aggregates from the API. */}
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
        <Cell k="Wallet" v={fmtUSD2(balance)} />
        <Cell k="In open questions" v={fmtUSD2(inPlay)} />
        <Cell k="Waiting for payout" v={fmtUSD2(locked)} />
        <Cell k="Won and lost" v={`${net >= 0 ? "+" : "−"}${fmtUSD2(Math.abs(net))}`} neon={net > 0} />
      </dl>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={current} onValueChange={(v) => onGroup(v as Group)}>
          <PillTabsList aria-label="My predictions">
            {GROUPS.map((g) => <PillTabsTrigger key={g.v} value={g.v}>{g.label} <span className="ml-1 font-mono text-xs tabular opacity-70">{{ active, waiting, done }[g.v].length}</span></PillTabsTrigger>)}
          </PillTabsList>
        </Tabs>
        {current === "done" && done.length > 0 && (
          <div className="flex gap-1 text-sm" role="group" aria-label="Filter finished predictions">
            {DONE_FILTERS.map(([v, l]) => (
              <button key={v} type="button" onClick={() => setDoneFilter(v)} aria-pressed={doneFilter === v} className={cn("rounded-full px-3 py-1", doneFilter === v ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}>{l}</button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4">
        {list.length ? (
          <ul className="divide-y overflow-hidden rounded-xl border">
            {list.map((r) => <PredictionRow key={r.p.id} r={r} />)}
          </ul>
        ) : (
          <EmptyState icon={Trophy} title={GROUPS.find((g) => g.v === current)!.empty} action={current !== "done" ? <Button variant="outline" onClick={onBrowse}>See open questions</Button> : undefined} />
        )}
      </div>
    </>
  );
}

function Cell({ k, v, sub, neon }: { k: string; v: string; sub?: React.ReactNode; neon?: boolean }) {
  return (
    <div className="bg-card px-4 py-3">
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className={cn("mt-1 font-mono text-xl font-bold tabular", neon && "text-neon")}>{v} <span className="font-sans text-xs font-normal text-muted-foreground">USDC</span></dd>
      {sub && <dd className="mt-0.5 text-xs text-muted-foreground">{sub}</dd>}
    </div>
  );
}

/** One short status for a row. The stage tabs already say which group it is in. */
function shortStatus({ p, m, o }: Row): { label: string; tone?: "neon" | "warn" | "muted" } {
  if (p.tx === "submitting" || p.tx === "recorded") return { label: "Confirming" };
  switch (o.key) {
    case "failed": return { label: "Not placed", tone: "muted" };
    case "open": return { label: `Closes in ${timeLeft(m.secondsLeft ?? 0)}` };
    case "awaiting": return { label: "Waiting for result" };
    case "challenge": return m.outcome === p.side ? { label: `Winning · final ${clock(challengeEnds(m))}`, tone: "neon" } : { label: `Losing · final ${clock(challengeEnds(m))}`, tone: "muted" };
    case "held": return { label: "Under review", tone: "warn" };
    case "won": return { label: "Won", tone: "neon" };
    case "lost": return { label: "Lost", tone: "muted" };
    default: return { label: "Refunded" };
  }
}

function PredictionRow({ r }: { r: Row }) {
  const { p, m, o } = r;
  const s = streamerByHandle(m.handle);
  const st = shortStatus(r);
  const pending = p.tx === "submitting" || p.tx === "recorded";
  const losing = o.key === "lost" || (o.key === "challenge" && m.outcome !== p.side);
  return (
    <li>
      <Link to={`/predictions/${p.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-secondary/40 md:grid-cols-[minmax(0,1fr)_190px_150px]">
        <span className="flex min-w-0 items-center gap-3">
          {s && <ChannelAvatar s={s} size={32} ring={false} className="shrink-0" />}
          <span className="min-w-0">
            <span className="block truncate font-semibold leading-snug">{m.question}</span>
            <span className="block text-xs text-muted-foreground">{s?.name}</span>
          </span>
        </span>
        <span className={cn("col-start-1 row-start-2 flex items-center gap-1.5 pl-11 text-sm md:col-start-auto md:row-start-auto md:pl-0", st.tone === "neon" ? "font-semibold text-neon" : st.tone === "warn" ? "text-warn" : st.tone === "muted" ? "text-muted-foreground" : "text-label")}>
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{st.label}
        </span>
        <span className="row-span-2 text-right font-mono text-sm tabular md:row-span-1">
          {o.key === "failed" ? <span className="text-muted-foreground">–</span>
            : o.key === "won" ? <b className="text-base text-neon">+{fmtUSD2(o.back - p.amount)}</b>
            : losing ? <span className="text-muted-foreground">−{fmtUSD2(p.amount)}</span>
            : o.key === "refunded" ? <span>{fmtUSD2(p.amount)}</span>
            : <><span className={p.side === "YES" ? "text-yes" : "text-no"}>{p.side === "YES" ? "Yes" : "No"}</span> {fmtUSD2(p.amount)} <span className="text-muted-foreground">→</span> <b>{fmtUSD2(o.back)}</b></>}
        </span>
      </Link>
    </li>
  );
}
