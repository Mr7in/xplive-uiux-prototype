/**
 * Creator tasks: the questions a creator asked, seen as work.
 *   To do     = voting closed, the creator must post the result (auto-voids 60 min after closing)
 *   Running   = voting open, becomes a To do when it closes
 *   In review = result posted, xp.live is checking or holding it (AI check, AI flag, dispute, paying)
 *   Done      = winners paid or everyone refunded
 * Used by: the "My questions" tab on Predictions, Studio > Predictions, the site and Studio banner,
 * the bell and Notifications page, and the owner card on the channel page.
 * PLACEHOLDER: GET /creator/questions (and a push/websocket event when a question closes).
 */
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AlarmClock, ArrowRight, Check, ChevronRight, Clock, Hourglass, Pause, Search, XCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { pool, yesPct, type Market } from "@/data/markets";
import { aiChecking } from "@/components/ai";
import { at, clock, closedAt, paidAt, settledAt, when } from "@/lib/ledger";
import { EmptyState, SplitBar } from "@/components/xp";
import { Tabs, PillTabsList, PillTabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { cn, fmt, fmtUSD2, fmtUSDC, timeLeft } from "@/lib/utils";

export type TaskGroup = "todo" | "running" | "review" | "done";
/** Unsettled questions are voided this long after voting closes. */
export const AUTO_VOID_MS = 60 * 60_000;
export const resultDeadline = (m: Market) => closedAt(m) + AUTO_VOID_MS;
export const isPaidOut = (m: Market) => { const t = paidAt(m); return !!t && t <= Date.now(); };

export function taskGroup(m: Market): TaskGroup {
  if (m.status === "open") return "running";
  if (m.status === "awaiting") return "todo";
  if (m.status === "voided") return "done";
  if (aiChecking(m) || m.aiCheck === "flagged" || m.dispute || !isPaidOut(m)) return "review";
  return "done";
}

/** Re-render every second for countdowns. */
export function useNow(ms = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}

/** The signed-in creator's questions, grouped. Empty for viewers. */
export function useCreatorTasks() {
  const { user, markets } = useStore();
  const handle = user?.role === "creator" ? user.channel : undefined;
  const mine = handle ? markets.filter((m) => m.handle === handle) : [];
  const by = (g: TaskGroup) => mine.filter((m) => taskGroup(m) === g);
  return {
    handle,
    isCreator: !!handle,
    todo: by("todo").sort((a, b) => resultDeadline(a) - resultDeadline(b)),
    running: by("running").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)),
    review: by("review").sort((a, b) => settledAt(b) - settledAt(a)),
    done: by("done").sort((a, b) => doneAt(b) - doneAt(a)),
  };
}
const doneAt = (m: Market) => (m.status === "voided" ? m.settledAt ?? closedAt(m) : paidAt(m) ?? settledAt(m));

export const resultHref = (m: Market, pick?: "YES" | "NO" | "VOID") => `/studio/predictions/${m.id}/result${pick ? `?r=${pick}` : ""}`;

/* ───────────────────────── The "do it now" card ───────────────────────── */

/** One question waiting for the creator's result. The three big buttons open the result flow with that pick selected. */
export function ResultTask({ m, compact = false, className }: { m: Market; compact?: boolean; className?: string }) {
  const now = useNow();
  const left = Math.max(0, Math.round((resultDeadline(m) - now) / 1000));
  const urgent = left < 15 * 60;
  return (
    <div className={cn("rounded-2xl border-2 border-warn/60 bg-warn-bg p-4 md:p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-warn"><Hourglass className="h-4 w-4" /> Your result is needed</span>
        <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-sm font-bold tabular", urgent ? "bg-live/15 text-live" : "bg-secondary")}>
          <AlarmClock className="h-3.5 w-3.5" /> {timeLeft(left)} left
        </span>
      </div>
      <p className={cn("mt-2 font-display font-bold leading-snug", compact ? "text-lg" : "text-xl")}>{m.question}</p>
      <p className="mt-1 text-sm text-label">
        Closed {when(closedAt(m)).replace(/^Today /, "at ")} · <span className="font-mono tabular">{fmt(m.predictors)}</span> viewers and <span className="font-mono tabular">{fmtUSDC(pool(m))}</span> are waiting.
        {!compact && <> No result by {clock(resultDeadline(m))}: it's voided and everyone is refunded.</>}
      </p>
      {!compact && m.rule && <p className="mt-1 text-xs text-muted-foreground">Rule: {m.rule}</p>}
      <p className="mt-3 text-sm font-semibold">What happened on stream?</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Button asChild variant="yes" size="lg"><Link to={resultHref(m, "YES")}>YES</Link></Button>
        <Button asChild variant="no" size="lg"><Link to={resultHref(m, "NO")}>NO</Link></Button>
        <Button asChild variant="outline" size="lg"><Link to={resultHref(m, "VOID")}>Void</Link></Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Next: we clip the moment as evidence, AI double-checks it, then xp.live pays the winners.</p>
    </div>
  );
}

/* ───────────────────────── Banner (site + Studio) ───────────────────────── */

/** Sticky strip under the header while the creator has results to post. Hidden on the result page itself. */
export function CreatorTaskBanner({ inset = false }: { inset?: boolean }) {
  const { todo } = useCreatorTasks();
  const now = useNow();
  if (!todo.length || typeof window !== "undefined" && /\/result/.test(window.location.hash)) return null;
  const m = todo[0];
  const left = Math.max(0, Math.round((resultDeadline(m) - now) / 1000));
  return (
    <div role="status" className={cn("border-warn/40 bg-warn-bg", inset ? "mb-6 rounded-xl border" : "border-b")}>
      <div className="mx-auto grid max-w-[1800px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-3 py-2 md:flex md:px-5">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-warn"><Hourglass className="h-4 w-4 shrink-0" /> {todo.length > 1 ? `${todo.length} results to post` : "Post your result"}</span>
        <span className="font-mono text-sm tabular text-label md:order-3">auto-voids in {timeLeft(left)}</span>
        <span className="min-w-0 truncate text-sm md:order-2 md:flex-1">“{m.question}”</span>
        <Button asChild size="sm" className="md:order-4"><Link to={todo.length > 1 ? "/studio/predictions" : resultHref(m)}>{todo.length > 1 ? "See all" : "Post result"} <ArrowRight /></Link></Button>
      </div>
    </div>
  );
}

/** Toast the moment one of the creator's questions closes. Mounted once per layout. */
export function CreatorTaskWatcher() {
  const { todo } = useCreatorTasks();
  const nav = useNavigate();
  const seen = React.useRef<Set<string> | null>(null);
  React.useEffect(() => {
    const ids = new Set(todo.map((m) => m.id));
    if (seen.current) {
      todo.filter((m) => !seen.current!.has(m.id)).forEach((m) =>
        toast.warning("Voting closed. Post your result", { description: m.question, duration: 12_000, action: { label: "Post result", onClick: () => nav(resultHref(m)) } }),
      );
    }
    seen.current = ids;
  }, [todo, nav]);
  return null;
}

/* ───────────────────────── Notifications ───────────────────────── */

export type TaskNotification = { id: string; text: string; when: string; href: string; read: boolean; kind: string; action?: boolean };

/** Bell items for the creator: one per question that needs them, newest first. Pending tasks stay unread until done. */
export function useCreatorNotifications(): TaskNotification[] {
  const { todo, review, done } = useCreatorTasks();
  useNow(15_000);
  const left = (m: Market) => Math.max(0, Math.round((resultDeadline(m) - Date.now()) / 60_000));
  return [
    ...todo.map((m) => ({ id: "t-" + m.id, text: `Post your result: “${m.question}”. ${fmt(m.predictors)} viewers are waiting, auto-voids in ${left(m)} min.`, when: when(closedAt(m)), href: resultHref(m), read: false, kind: "To do", action: true })),
    ...review.filter((m) => m.aiCheck === "flagged").map((m) => ({ id: "f-" + m.id, text: `AI couldn't confirm your result on “${m.question}”. Payout is held. Add a note for the reviewer.`, when: when(settledAt(m)), href: "/studio/predictions?tab=review", read: !!m.aiFlag?.creatorNote, kind: "To do", action: !m.aiFlag?.creatorNote })),
    ...review.filter((m) => m.dispute).map((m) => ({ id: "d-" + m.id, text: `A viewer disputed your result on “${m.question}”. An admin reviews it. Nothing to do for now.`, when: when(at(m.dispute!.filedMinsAgo)), href: "/studio/predictions?tab=review", read: true, kind: "Your questions" })),
    ...done.slice(0, 2).filter((m) => m.status === "settled").map((m) => ({ id: "p-" + m.id, text: `Winners paid on “${m.question}”. Your fee: ${fmtUSD2(pool(m) * 0.01)} USDC.`, when: when(paidAt(m) ?? settledAt(m)), href: "/studio/predictions?tab=done", read: true, kind: "Your questions" })),
  ];
}

/* ───────────────────────── Overview ───────────────────────── */

const GROUPS: { v: TaskGroup; label: string; hint: string; empty: string }[] = [
  { v: "todo", label: "To do", hint: "Voting closed. Post what happened on stream before the timer runs out.", empty: "Nothing to do. When a question closes, it shows up here." },
  { v: "running", label: "Running", hint: "Voting is open. Each one moves to To do when it closes.", empty: "No question running. Ask one from Studio while you're live." },
  { v: "review", label: "In review", hint: "Your result is in. xp.live is checking it or paying out. Nothing to do unless it asks for a note.", empty: "Nothing in review." },
  { v: "done", label: "Done", hint: "Winners paid or everyone refunded.", empty: "No finished questions yet." },
];

/** The creator's overview: summary strip, four groups, one row per question. */
export function CreatorQuestions({ tab, onTab, askHref = "/studio/predictions", reviewExtra }: { tab?: TaskGroup | null; onTab?: (t: TaskGroup) => void; askHref?: string; reviewExtra?: React.ReactNode }) {
  const t = useCreatorTasks();
  const [local, setLocal] = React.useState<TaskGroup | null>(null);
  const groups = { todo: t.todo, running: t.running, review: t.review, done: t.done };
  const current: TaskGroup = tab ?? local ?? (t.todo.length ? "todo" : t.running.length ? "running" : t.review.length ? "review" : "done");
  const set = (g: TaskGroup) => (onTab ? onTab(g) : setLocal(g));
  const settled = t.done.filter((m) => m.status === "settled");
  const fees = settled.reduce((a, m) => a + pool(m) * 0.01, 0);
  const medianMins = median(settled.concat(t.review.filter((m) => m.status === "settled")).map((m) => (settledAt(m) - closedAt(m)) / 60_000));

  return (
    <div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
        <Cell k="Results to post" v={String(t.todo.length)} warn={t.todo.length > 0} sub={t.todo.length ? "Do these now" : "All caught up"} />
        <Cell k="Running" v={String(t.running.length)} sub={t.running.length ? `${fmt(t.running.reduce((a, m) => a + m.predictors, 0))} viewers in` : "No question open"} />
        <Cell k="Your fees from paid questions" v={fmtUSD2(fees)} unit="USDC" sub={`${settled.length} paid out`} />
        <Cell k="Your typical time to post" v={medianMins == null ? "–" : `${Math.max(1, Math.round(medianMins))} min`} sub="Closed to result posted" />
      </dl>

      <Tabs value={current} onValueChange={(v) => set(v as TaskGroup)} className="mt-6">
        <PillTabsList aria-label="My questions">
          {GROUPS.map((g) => (
            <PillTabsTrigger key={g.v} value={g.v}>
              {g.label}
              <span className={cn("ml-1.5 font-mono text-xs tabular", g.v === "todo" && groups.todo.length ? "rounded bg-warn/20 px-1.5 text-warn" : "opacity-70")}>{groups[g.v].length}</span>
              {g.v === "review" && groups.review.some((m) => m.aiCheck === "flagged" && !m.aiFlag?.creatorNote) && <span className="ml-1 h-1.5 w-1.5 rounded-full bg-warn" aria-label="needs a note" />}
            </PillTabsTrigger>
          ))}
        </PillTabsList>
      </Tabs>
      <p className="mt-2 text-sm text-muted-foreground">{GROUPS.find((g) => g.v === current)!.hint}</p>

      <div className="mt-4">
        {current === "review" && reviewExtra}
        {groups[current].length === 0 ? (
          <EmptyState title={GROUPS.find((g) => g.v === current)!.empty} action={current === "running" ? <Button asChild variant="outline"><Link to={askHref}>Ask a question</Link></Button> : undefined} />
        ) : current === "todo" ? (
          <div className="grid gap-4 lg:grid-cols-2">{t.todo.map((m) => <ResultTask key={m.id} m={m} />)}</div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border">
            {groups[current].map((m) => current === "running" ? <RunningRow key={m.id} m={m} /> : <QuestionRow key={m.id} m={m} />)}
          </ul>
        )}
      </div>
    </div>
  );
}

function median(xs: number[]) { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }

function Cell({ k, v, sub, unit, warn }: { k: string; v: string; sub?: string; unit?: string; warn?: boolean }) {
  return (
    <div className="bg-card px-4 py-3">
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className={cn("mt-1 font-mono text-xl font-bold tabular", warn && "text-warn")}>{v}{unit && <span className="ml-1.5 font-sans text-xs font-normal text-muted-foreground">{unit}</span>}</dd>
      {sub && <dd className="mt-0.5 text-xs text-muted-foreground">{sub}</dd>}
    </div>
  );
}

function RunningRow({ m }: { m: Market }) {
  const { closeMarket } = useStore();
  return (
    <li className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-center">
      <div className="min-w-0">
        <p className="font-semibold leading-snug">{m.question}</p>
        <div className="mt-2 max-w-sm"><SplitBar m={m} /></div>
        <p className="mt-1 font-mono text-xs text-muted-foreground"><span className="text-yes">YES {yesPct(m)}%</span> · {fmt(m.predictors)} in · {fmtUSDC(pool(m))}</p>
      </div>
      <p className="text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold"><Clock className="h-3.5 w-3.5" /> Closes in <span className="font-mono tabular">{timeLeft(m.secondsLeft ?? 0)}</span></span>
        <span className="block text-xs text-muted-foreground">Then it's your turn to post the result.</span>
      </p>
      <Button variant="secondary" size="sm" onClick={() => { closeMarket(m.id); toast("Voting closed", { description: "It's in To do now." }); }}><XCircle /> Close now</Button>
    </li>
  );
}

function QuestionRow({ m }: { m: Market }) {
  const s = statusOf(m);
  const Icon = s.icon;
  return (
    <li>
      <Link to={m.aiCheck === "flagged" && !m.aiFlag?.creatorNote ? "/studio/predictions?tab=review" : resultHref(m)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-secondary/40 md:grid-cols-[minmax(0,1fr)_240px_120px_16px]">
        <span className="min-w-0">
          <span className="block font-semibold leading-snug">{m.question}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {m.status === "voided" ? "Voided" : <>Result <b className={m.outcome === "YES" ? "text-yes" : "text-no"}>{m.outcome}</b>{m.settledByMod ? ` by ${m.settledByMod} (mod)` : " by you"}</>} · {fmt(m.predictors)} viewers · {when(closedAt(m))}
          </span>
        </span>
        <span className="col-start-1 row-start-2 text-sm md:col-start-auto md:row-start-auto">
          <span className={cn("inline-flex items-center gap-1.5 font-semibold", s.tone)}><Icon className={cn("h-3.5 w-3.5", s.spin && "animate-spin")} /> {s.label}</span>
          <span className="block text-xs text-muted-foreground">{s.sub}</span>
        </span>
        <span className="row-span-2 text-right md:row-span-1">
          <span className="block font-mono font-bold tabular">{fmtUSD2(pool(m))}</span>
          <span className="block text-xs text-muted-foreground">{m.status === "settled" ? `fee ${fmtUSD2(pool(m) * 0.01)}` : "refunded"}</span>
        </span>
        <ChevronRight className="hidden h-4 w-4 text-muted-foreground md:block" aria-hidden />
      </Link>
    </li>
  );
}

function statusOf(m: Market): { label: string; sub: string; icon: React.ElementType; tone?: string; spin?: boolean } {
  if (m.status === "voided") return { label: "Refunded", sub: m.voidReason ?? "Everyone got their USDC back", icon: Check, tone: "text-label" };
  if (aiChecking(m)) return { label: "AI checking", sub: "Usually under a minute", icon: Search, tone: "text-foreground" };
  if (m.aiCheck === "flagged") return { label: m.aiFlag?.creatorNote ? "Held, note sent" : "Held: add a note", sub: m.aiFlag?.reason ?? "A person reviews the clip", icon: Pause, tone: "text-warn" };
  if (m.dispute) return { label: "Disputed", sub: `By ${m.dispute.by}. An admin decides, payouts held`, icon: Pause, tone: "text-warn" };
  if (!isPaidOut(m)) return { label: "Paying winners", sub: "A few minutes", icon: Clock };
  return { label: "Paid", sub: `Winners paid ${when(paidAt(m)!).replace(/^Today/, "today")}${m.disputeOutcome === "rejected" ? " · dispute rejected" : ""}`, icon: Check, tone: "text-neon" };
}
