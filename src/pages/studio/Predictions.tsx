import { AiBadge, AiMarkIcon } from "@/components/ai";
import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Clock, Hourglass, Lock, Plus, TimerReset, XCircle } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { pool, yesPct, type Market } from "@/data/markets";
import { EmptyState, MarketStatus, PageHeader, SplitBar } from "@/components/xp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, fmt, fmtUSDC, timeLeft } from "@/lib/utils";
import { CompanionPromo } from "./Companion";
import { CreatorQuestions, ResultTask, useCreatorTasks, type TaskGroup } from "@/components/creatorTasks";

const DURATIONS = [
  { v: "60", l: "1 min" }, { v: "120", l: "2 min" }, { v: "300", l: "5 min" }, { v: "600", l: "10 min" }, { v: "900", l: "15 min" },
];
const STARTERS = ["Will the next bonus buy pay over 100×?", "Will I hit a max win tonight?", "Will the next spin land a bonus?"];

/** Ask a YES/NO question. Outcomes are fixed: there is no free-text outcome field. */
export function AskQuestion({ compact = false }: { compact?: boolean }) {
  const { user, markets, createMarket } = useStore();
  const [q, setQ] = React.useState("");
  const [rule, setRule] = React.useState("");
  const [dur, setDur] = React.useState("300");
  const busy = markets.find((m) => m.handle === user?.channel && m.status === "open");
  const qOk = q.trim().length >= 10 && q.trim().endsWith("?");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.channel || !qOk || busy) return;
    createMarket(user.channel, q.trim(), rule.trim() || "Settled on what viewers can see on stream.", Number(dur));
    toast.success("Question is live", { description: `Viewers can predict for ${DURATIONS.find((d) => d.v === dur)?.l}.` });
    setQ(""); setRule("");
  };
  return (
    <Card className={cn(!compact && "border-neon/25")}>
      <CardHeader>
        <CardTitle className="text-lg">Ask a question</CardTitle>
        <CardDescription>Viewers answer YES or NO before the timer ends. Ask about something that’s decided after it closes.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="q">Question</Label>
            <Input id="q" value={q} onChange={(e) => setQ(e.target.value.slice(0, 120))} placeholder="Will the next bonus buy pay over 100×?" className="h-12 text-base" />
            <div className="flex justify-between text-xs text-muted-foreground"><span>{q && !q.trim().endsWith("?") ? "End with a question mark." : "Clear, about one event, answerable with YES or NO."}</span><span className="font-mono">{q.length}/120</span></div>
            {!compact && !q && (
              <div className="flex flex-wrap gap-1.5">{STARTERS.map((s) => <button type="button" key={s} onClick={() => setQ(s)} className="rounded-full border px-3 py-1 text-xs text-label hover:border-input hover:text-foreground">{s}</button>)}</div>
            )}
          </div>
          <div className="grid gap-2">
            <Label>Outcomes</Label>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex h-11 items-center justify-between rounded-lg border border-yes/30 bg-yes-tint px-3 font-display font-bold text-yes">YES <Lock className="h-3.5 w-3.5 opacity-70" /></div>
              <div className="flex h-11 items-center justify-between rounded-lg border border-no/30 bg-no-tint px-3 font-display font-bold text-no">NO <Lock className="h-3.5 w-3.5 opacity-70" /></div>
            </div>
            <p className="text-xs text-muted-foreground">Every question has exactly two outcomes, YES and NO.</p>
          </div>
          {!compact && (
            <div className="grid gap-2">
              <Label htmlFor="rule">How it’s decided <span className="font-normal text-muted-foreground">(shown to viewers)</span></Label>
              <Textarea id="rule" rows={2} value={rule} onChange={(e) => setRule(e.target.value.slice(0, 200))} placeholder="Next bonus buy after the question closes. Multiplier as shown by the game." />
            </div>
          )}
          <div className="grid gap-2">
            <Label>Open for</Label>
            <ToggleGroup type="single" value={dur} onValueChange={(v) => v && setDur(v)} className="w-fit flex-wrap" aria-label="Open for">
              {DURATIONS.map((d) => <ToggleGroupItem key={d.v} value={d.v}>{d.l}</ToggleGroupItem>)}
            </ToggleGroup>
          </div>
          <p className="flex items-start gap-2 rounded-lg border border-foreground/15 bg-foreground/[0.03] px-3 py-2 text-xs text-label"><AiMarkIcon className="mt-px h-4 w-4 text-foreground" /><span><span className="font-semibold text-foreground">You or a mod settle it. AI double-checks it.</span> Before winners are paid, AI checks your result against this rule and the stream. Viewers see “Checked by AI”.</span></p>
          {busy && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">“{busy.question}” is still open. Close it before asking the next one.</p>}
          <Button type="submit" size="lg" disabled={!qOk || !!busy}><Plus /> Start question</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function RunningQuestion({ m }: { m: Market }) {
  const { closeMarket, extendMarket } = useStore();
  const [confirmVoid, setConfirmVoid] = React.useState(false);
  const nav = useNavigate();
  return (
    <Card className="border-neon/30">
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-center justify-between"><span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neon"><span className="h-2 w-2 animate-live-pulse rounded-full bg-lime" /> Running now</span><span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 font-mono text-sm font-bold"><Clock className="h-3.5 w-3.5" />{timeLeft(m.secondsLeft ?? 0)}</span></div>
        <p className="font-display text-xl font-bold leading-snug">{m.question}</p>
        <SplitBar m={m} />
        <div className="flex justify-between font-mono text-xs"><span className="text-yes">YES {yesPct(m)}% · {fmt(m.yesPool)}</span><span className="text-muted-foreground">{fmt(m.predictors)} in</span><span className="text-no">{fmt(m.noPool)} · {100 - yesPct(m)}% NO</span></div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="secondary" onClick={() => { closeMarket(m.id); toast("Predictions closed", { description: "Settle it once it’s decided on stream. AI double-checks before payout." }); }}><XCircle /> Close now</Button>
          <Button variant="outline" onClick={() => extendMarket(m.id, 60)}><TimerReset /> +1 min</Button>
          <Button variant="ghost" onClick={() => setConfirmVoid(true)}>Void</Button>
        </div>
      </CardContent>
      <Dialog open={confirmVoid} onOpenChange={setConfirmVoid}>
        <DialogContent>
          <DialogHeader><DialogTitle>Void this question?</DialogTitle><DialogDescription>Predictions close and all {fmt(m.predictors)} predictors get their USDC back. You’ll pick a reason on the next screen.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="secondary" onClick={() => setConfirmVoid(false)}>Keep it running</Button><Button variant="destructive" onClick={() => { closeMarket(m.id); setConfirmVoid(false); nav(`/studio/predictions/${m.id}/result?void=1`); }}>Close and void</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** Kept for existing imports: the "do it now" card lives in components/creatorTasks. */
export function NeedsResult({ m }: { m: Market }) {
  return <ResultTask m={m} compact />;
}

/** The AI couldn't confirm the creator's result: payout held, creator can add a note for the reviewer. */
export function FlaggedResult({ m }: { m: Market }) {
  const { noteOnFlag } = useStore();
  const [note, setNote] = React.useState("");
  const sent = m.aiFlag?.creatorNote;
  return (
    <Card className="border-2 border-warn/60">
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-center justify-between gap-2"><AiBadge flagged /><span className="text-xs text-label">You settled {m.outcome}</span></div>
        <p className="font-display text-xl font-bold leading-snug">{m.question}</p>
        <div className="rounded-lg bg-warn/10 px-3 py-2 text-sm"><p className="font-semibold text-warn">AI couldn’t confirm your result</p><p className="mt-0.5 text-label">{m.aiFlag?.reason}</p></div>
        <p className="text-sm text-label">{fmtUSDC(pool(m))} is held. A person at xp.live reviews the clip {m.aiFlag?.reviewEta}. If your result stands, winners are paid. If not, it’s corrected.</p>
        {sent ? (
          <p className="rounded-lg border px-3 py-2 text-sm"><span className="text-muted-foreground">Your note to the reviewer:</span> “{sent}”</p>
        ) : (
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; noteOnFlag(m.id, note.trim()); toast.success("Note sent to the reviewer"); }}>
            <Label htmlFor={`fn-${m.id}`}>Add a note for the reviewer <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id={`fn-${m.id}`} rows={2} value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} placeholder="Bonus 5 was re-bought, the tracker didn't update." />
            <Button type="submit" variant="outline" disabled={!note.trim()}>Send note</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export default function StudioPredictions() {
  usePageMeta("My questions · Studio");
  const [params, setParams] = useSearchParams();
  const { user, markets } = useStore();
  const tasks = useCreatorTasks();
  const open = markets.find((m) => m.handle === user?.channel && m.status === "open");
  const needsNote = tasks.review.filter((m) => m.aiCheck === "flagged" && !m.aiFlag?.creatorNote);
  const tab = (params.get("tab") as TaskGroup) || null;

  const overview = (
    <section aria-labelledby="mq">
      <h2 id="mq" className="mb-3 font-display text-xl font-bold">Your questions</h2>
      <CreatorQuestions tab={tab} onTab={(t) => setParams({ tab: t })} reviewExtra={needsNote.length > 0 && <div className="mb-4 grid gap-4 lg:grid-cols-2">{needsNote.map((m) => <FlaggedResult key={m.id} m={m} />)}</div>} />
    </section>
  );
  const ask = (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <AskQuestion />
      <div className="space-y-4">
        {open ? <RunningQuestion m={open} /> : <CompanionPromo />}
        <Card>
          <CardHeader><CardTitle>Good questions</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-label">
            <p>✓ About one event that viewers will see on stream.</p>
            <p>✓ Decided after the timer ends, not already happening.</p>
            <p>✗ Not about you breaking rules, age, or personal details.</p>
            <p>✗ Never about outcomes you control in secret.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="My questions" description="Ask YES/NO questions about your stream, then post each result when voting closes. One question runs at a time." />
      {/* Results to post come first: they are the creator's job and they expire. */}
      {tasks.todo.length ? <>{overview}{ask}</> : <>{ask}{overview}</>}
    </div>
  );
}
