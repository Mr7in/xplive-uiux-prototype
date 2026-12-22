import * as React from "react";
import { ShieldCheck, Smile } from "lucide-react";
import { useStore } from "@/lib/store";
import { useRequireAuth } from "@/components/auth";
import { chatLines, chatUsers } from "@/data/viewer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Link } from "react-router-dom";
import { yesPct, type Side } from "@/data/markets";
import { stageOf, type Stage } from "@/lib/ledger";
import { MyLine, QuestionCard } from "@/components/predict";
import { QuestionRow } from "@/components/deck";
import { estimateBack, positionOutcome } from "@/components/trust";
import { cn, fmtUSD2, sanitizeChat } from "@/lib/utils";

interface ChatMsg { id: number; user: string; color: string; text: string; kind?: "event" | "creator" | "me" }
/**
 * Prediction events are lines in the chat timeline (iteration 10): a question when it is asked, your
 * own prediction, other people's picks, "answers closed", the result, and your payout. There is no
 * separate questions panel anywhere.
 */
interface ChatEv { id: number; ev: "q" | "mine" | "closed" | "result" | "paid" | "pick"; marketId: string; posId?: string; user?: string; side?: Side }
type Item = ChatMsg | ChatEv;
const isEv = (x: Item): x is ChatEv => "ev" in x;
let uid = 10_000;
const nid = () => uid++;

function useChat(handle: string, live: boolean, creatorName: string) {
  const { markets, positions, user } = useStore();
  const latest = React.useRef(markets);
  latest.current = markets;
  const seed = React.useCallback(
    (): ChatMsg[] =>
      Array.from({ length: 14 }).map((_, i) => {
        const u = chatUsers[(i * 4 + handle.length) % chatUsers.length];
        return { id: i, user: u.name, color: u.color, text: chatLines[(i * 7 + handle.length * 3) % chatLines.length] };
      }),
    [handle]
  );
  const [msgs, setMsgs] = React.useState<Item[]>(seed);
  React.useEffect(() => {
    setMsgs([...seed(), { id: 999, user: creatorName, color: "#c8ff00", text: "welcome in everyone", kind: "creator" }]);
    if (!live) return;
    const t = window.setInterval(() => {
      const u = chatUsers[Math.floor(Math.random() * chatUsers.length)];
      const open = latest.current.filter((m) => m.handle === handle && m.status === "open");
      // Now and then a viewer's pick shows up between messages, so answers are part of the conversation.
      const line: Item = open.length && Math.random() < 0.1
        ? (() => { const m = open[Math.floor(Math.random() * open.length)]; return { id: nid(), ev: "pick" as const, marketId: m.id, user: u.name, side: (Math.random() * 100 < yesPct(m) ? "YES" : "NO") as Side }; })()
        : { id: nid(), user: u.name, color: u.color, text: chatLines[Math.floor(Math.random() * chatLines.length)] };
      setMsgs((m) => {
        if (m.length < 140) return [...m, line];
        const drop = m.findIndex((x) => !isEv(x) || x.ev === "pick"); // old chatter goes first; questions and results stay
        return [...m.slice(0, drop), ...m.slice(drop + 1), line];
      });
    }, 2200);
    return () => window.clearInterval(t);
  }, [handle, live, creatorName, seed]);

  /* Turn store changes into timeline entries. PLACEHOLDER: these arrive as realtime chat events from the API. */
  const seen = React.useRef(new Map<string, Stage>());
  const seenPos = React.useRef(new Set<string>());
  const seededFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    const list = markets.filter((m) => m.handle === handle);
    const myPos = user ? positions.filter((p) => p.tx !== "failed") : [];
    const owner = user?.channel === handle;
    const add: ChatEv[] = [];
    const ev = (kind: ChatEv["ev"], marketId: string, posId?: string) => add.push({ id: nid(), ev: kind, marketId, posId });
    if (seededFor.current !== handle) {
      // First load: only what is open right now (for the creator, also any result still to post).
      // Earlier questions and your own predictions are in the Predictions tab under the video.
      seededFor.current = handle;
      seen.current = new Map(list.map((m) => [m.id, stageOf(m)]));
      seenPos.current = new Set(myPos.map((p) => p.id));
      if (owner) list.filter((m) => stageOf(m) === "result").forEach((m) => ev("closed", m.id));
      list.filter((m) => m.status === "open").sort((x, y) => (y.secondsLeft ?? 0) - (x.secondsLeft ?? 0)).forEach((m) => ev("q", m.id));
    } else {
      for (const m of list) {
        const prev = seen.current.get(m.id), st = stageOf(m);
        seen.current.set(m.id, st);
        if (prev === undefined) ev("q", m.id);
        else if (prev !== st) {
          if (st === "result") ev("closed", m.id);
          else if (st === "challenge" || st === "void") ev("result", m.id);
          else if (st === "paid") { const p = myPos.find((x) => x.marketId === m.id && x.side === m.outcome); if (p) ev("paid", m.id, p.id); }
        }
      }
      for (const p of myPos) if (!seenPos.current.has(p.id)) { seenPos.current.add(p.id); if (list.some((m) => m.id === p.marketId)) ev("mine", p.marketId, p.id); }
    }
    if (add.length) setMsgs((m) => [...m, ...add]);
  }, [markets, positions, user, handle]);
  return [msgs, setMsgs] as const;
}

const yn = (s: Side) => (s === "YES" ? "Yes" : "No");
const tone = (s: Side) => (s === "YES" ? "text-yes" : "text-no");

/** Does this entry still need the person looking at it? Those stay reachable when they scroll out of view. */
function useNeedsMe(handle: string) {
  const { markets, positions, user } = useStore();
  const owner = user?.channel === handle;
  return (e: ChatEv) => {
    const m = markets.find((x) => x.id === e.marketId);
    if (!m) return false;
    const st = stageOf(m);
    if (e.ev === "q") return st === "open" && (owner || !(user && positions.some((p) => p.marketId === m.id && p.tx !== "failed")));
    return e.ev === "closed" && owner && st === "result";
  };
}

/** One prediction entry in the timeline. Viewers act on a question right here; so does the creator. */
function EventLine({ e, handle, creatorName, plain }: { e: ChatEv; handle: string; creatorName: string; plain?: boolean }) {
  const { markets, positions, user } = useStore();
  const m = markets.find((x) => x.id === e.marketId);
  if (!m) return null;
  const owner = user?.channel === handle;
  const st = stageOf(m);
  const mine = user ? positions.filter((p) => p.marketId === m.id && p.tx !== "failed") : [];
  const n = (v: number) => <span className="font-mono tabular">{fmtUSD2(v)}</span>;
  const box = "block rounded-lg bg-secondary/60 px-3 py-2";
  const about = (label: string) => <span className="block truncate text-xs text-muted-foreground">{label} · {m.question}</span>;

  switch (e.ev) {
    case "q":
      if (owner && st === "open") return <QuestionRow m={m} className="!rounded-xl !px-3" />;
      // Stays a live card while the question is open, so a viewer can predict again from chat.
      if (!owner && st === "open" && !plain) {
        return (
          <div className="rounded-xl border bg-background p-3">
            <p className="mb-1 text-xs text-muted-foreground">{creatorName} asks</p>
            <QuestionCard m={m} showMine={false} />
          </div>
        );
      }
      return <p className="leading-relaxed"><span className="font-semibold text-neon">{creatorName}</span><span className="text-label"> asked: {m.question}</span></p>;
    case "mine": {
      const p = positions.find((x) => x.id === e.posId);
      if (!p) return null;
      return (
        <Link to={`/predictions/${p.id}`} className={cn(box, "hover:bg-secondary")}>
          {about("You predicted")}
          {p.tx === "failed" ? <span className="text-muted-foreground">Not placed</span> : <span><b className={tone(p.side)}>{yn(p.side)}</b> {n(p.amount)} <span className="text-muted-foreground">→</span> {n(positionOutcome(m, p).back || estimateBack(m, p.side, p.amount))}</span>}
        </Link>
      );
    }
    case "closed":
      if (owner && st === "result") return <QuestionRow m={m} className="!rounded-xl !px-3" />;
      return <p className="truncate text-xs text-muted-foreground">Answers closed · {m.question}</p>;
    case "result":
      return (
        <div className={box}>
          {about("Result")}
          {st === "void" || !m.outcome ? <span className="text-muted-foreground">Cancelled. Everyone is refunded.</span>
            : mine.length && !owner ? mine.map((p) => <MyLine key={p.id} m={m} p={p} />)
            : <span><b className={tone(m.outcome)}>{yn(m.outcome)}</b> won</span>}
        </div>
      );
    case "paid": {
      const p = positions.find((x) => x.id === e.posId);
      return p ? <p className="font-semibold text-neon">+{n(positionOutcome(m, p).back)} USDC paid to you</p> : null;
    }
    default:
      return <p className="text-xs text-muted-foreground">{e.user} predicted <b className={tone(e.side!)}>{yn(e.side!)}</b></p>;
  }
}

/** Default emotes every channel has, so the picker is never empty. PLACEHOLDER: global + channel emotes from the emote service. */
const EMOTES = ["😂", "🔥", "👏", "😮", "💀", "🙏", "❤️", "👀", "🎉", "😭", "💪", "🤝", "GG", "LFG", "F", "W"];

/** Live stream chat. Fills its container: give the wrapper a height (or flex-1 in a column). */
/** `plainQuestions`: the open questions are shown as cards elsewhere on the page (phone layout), so chat only mentions them. */
export function StreamChat({ handle, live, creatorName, pinned, plainQuestions, className }: { handle: string; live: boolean; creatorName: string; pinned?: React.ReactNode; plainQuestions?: boolean; className?: string }) {
  const { user } = useStore();
  const guard = useRequireAuth();
  const [msgs, setMsgs] = useChat(handle, live, creatorName);
  const [text, setText] = React.useState("");
  const [paused, setPaused] = React.useState(false);
  const listRef = React.useRef<HTMLOListElement>(null);
  // Don't yank the list while someone is aiming at a button in it.
  const hold = React.useRef({ hover: false, until: 0 });
  React.useEffect(() => {
    const el = listRef.current;
    if (el && !paused && !hold.current.hover && Date.now() > hold.current.until) el.scrollTop = el.scrollHeight;
  }, [msgs, paused]);

  // Entries that still need you (an open question you haven't answered; for the creator, a result to post)
  // are repeated at the top of chat only while their own line is scrolled out of view.
  const needsMe = useNeedsMe(handle);
  const [gone, setGone] = React.useState<Set<number>>(new Set());
  const io = React.useRef<IntersectionObserver | null>(null);
  React.useEffect(() => {
    if (!listRef.current || typeof IntersectionObserver === "undefined") return;
    io.current = new IntersectionObserver((entries) => setGone((prev) => {
      const next = new Set(prev);
      for (const en of entries) { const id = Number((en.target as HTMLElement).dataset.ev); if (en.isIntersecting) next.delete(id); else next.add(id); }
      return next;
    }), { root: listRef.current, threshold: 0.01 });
    return () => io.current?.disconnect();
  }, []);
  React.useEffect(() => { listRef.current?.querySelectorAll("[data-ev]").forEach((el) => io.current?.observe(el)); }, [msgs]);
  const plain = !!plainQuestions && user?.channel !== handle;
  const docked = plain ? [] : msgs.filter((x): x is ChatEv => isEv(x) && gone.has(x.id) && needsMe(x));
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    guard(() => {
      const clean = sanitizeChat(text.trim());
      if (!clean) return;
      setMsgs((m) => [...m, { id: Date.now(), user: user!.name, color: "#c8ff00", text: clean, kind: "me" }]);
      setText("");
    });
  };
  return (
    <section aria-label="Stream chat" className={cn("flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card", className)}>
      {pinned && <div className="shrink-0 border-b p-2.5">{pinned}</div>}
      {docked.length > 0 && <div className="max-h-[45%] shrink-0 space-y-2 overflow-y-auto border-b p-2.5 text-sm">{docked.map((e) => <EventLine key={e.id} e={e} handle={handle} creatorName={creatorName} />)}</div>}
      <ol ref={listRef} onPointerEnter={() => { hold.current.hover = true; }} onPointerLeave={() => { hold.current.hover = false; }} onPointerDown={() => { hold.current.until = Date.now() + 6000; }} onScroll={(e) => { const el = e.currentTarget; setPaused(el.scrollHeight - el.scrollTop - el.clientHeight > 40); }} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-3 text-sm" aria-live="polite" aria-relevant="additions">
        {msgs.map((m) => isEv(m) ? (
          <li key={m.id} data-ev={m.ev === "q" || m.ev === "closed" ? m.id : undefined} className={cn(m.ev !== "pick" && "py-0.5")}><EventLine e={m} handle={handle} creatorName={creatorName} plain={plain} /></li>
        ) : (
          <li key={m.id} className={cn("chat-safe leading-relaxed", m.kind === "creator" && "rounded-md bg-neon/[0.06] px-2 py-1")}>
            {m.kind === "creator" && <Badge variant="neon" className="mr-1.5 px-1 py-0 text-[10px]">Creator</Badge>}
            <span className="font-semibold" style={{ color: `color-mix(in oklab, ${m.color} 60%, hsl(var(--foreground)))` }}>{m.user}</span>
            <span className="text-label">: {m.text}</span>
          </li>
        ))}
      </ol>
      {paused && <button onClick={() => setPaused(false)} className="mx-4 mb-2 rounded-md bg-secondary py-1.5 text-xs font-semibold">Chat paused · jump to latest</button>}
      <form onSubmit={send} className="flex items-center gap-1.5 border-t p-2.5">
        <Input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => !user && guard(() => {})} maxLength={300} placeholder={user ? (live ? "Send a message" : "Chat is open while offline") : "Log in to chat"} aria-label="Chat message" />
        <span className="hidden text-muted-foreground sm:inline-flex" title="AutoMod on: messages are filtered for spam and abuse" aria-label="AutoMod on"><ShieldCheck className="h-4 w-4" /></span>
        <Popover>
          <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label="Emotes"><Smile /></Button></PopoverTrigger>
          <PopoverContent align="end" side="top" className="w-64 p-2">
            <div className="grid grid-cols-8 gap-0.5" role="group" aria-label="Emotes">
              {EMOTES.map((e) => (
                <button key={e} type="button" onClick={() => guard(() => setText((t) => (t ? `${t} ${e}` : e).slice(0, 300)))} className={cn("grid h-8 place-items-center rounded-md hover:bg-secondary", e.length > 2 ? "col-span-2 text-xs font-bold" : "text-lg")}>{e}</button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <Button type="submit" variant="secondary" disabled={!text.trim()}>Chat</Button>
      </form>
    </section>
  );
}
