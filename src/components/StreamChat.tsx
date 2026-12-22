import * as React from "react";
import { ShieldCheck, Smile } from "lucide-react";
import { useStore } from "@/lib/store";
import { useRequireAuth } from "@/components/auth";
import { chatLines, chatUsers } from "@/data/viewer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, sanitizeChat } from "@/lib/utils";

interface ChatMsg { id: number; user: string; color: string; text: string; kind?: "event" | "creator" | "me" }

function useChat(handle: string, live: boolean, creatorName: string) {
  const seed = React.useCallback(
    (): ChatMsg[] =>
      Array.from({ length: 14 }).map((_, i) => {
        const u = chatUsers[(i * 4 + handle.length) % chatUsers.length];
        return { id: i, user: u.name, color: u.color, text: chatLines[(i * 7 + handle.length * 3) % chatLines.length] };
      }),
    [handle]
  );
  const [msgs, setMsgs] = React.useState<ChatMsg[]>(seed);
  React.useEffect(() => {
    setMsgs([...seed(), { id: 999, user: creatorName, color: "#c8ff00", text: "welcome in everyone, predictions open on stream", kind: "creator" }]);
    if (!live) return;
    let n = 1000;
    const t = window.setInterval(() => {
      const u = chatUsers[Math.floor(Math.random() * chatUsers.length)];
      setMsgs((m) => [...m.slice(-80), { id: n++, user: u.name, color: u.color, text: chatLines[Math.floor(Math.random() * chatLines.length)] }]);
    }, 2200);
    return () => window.clearInterval(t);
  }, [handle, live, creatorName, seed]);
  return [msgs, setMsgs] as const;
}

/** Default emotes every channel has, so the picker is never empty. PLACEHOLDER: global + channel emotes from the emote service. */
const EMOTES = ["😂", "🔥", "👏", "😮", "💀", "🙏", "❤️", "👀", "🎉", "😭", "💪", "🤝", "GG", "LFG", "F", "W"];

/** Live stream chat. Fills its container: give the wrapper a height (or flex-1 in a column). */
export function StreamChat({ handle, live, creatorName, pinned, className }: { handle: string; live: boolean; creatorName: string; pinned?: React.ReactNode; className?: string }) {
  const { user } = useStore();
  const guard = useRequireAuth();
  const [msgs, setMsgs] = useChat(handle, live, creatorName);
  const [text, setText] = React.useState("");
  const [paused, setPaused] = React.useState(false);
  const listRef = React.useRef<HTMLOListElement>(null);
  React.useEffect(() => {
    const el = listRef.current;
    if (el && !paused) el.scrollTop = el.scrollHeight;
  }, [msgs, paused]);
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
      {/* Questions sit on top of chat (the Twitch "prediction in chat" pattern). Empty when there are none. */}
      {pinned && <div className="max-h-[62%] shrink-0 overflow-y-auto border-b empty:hidden">{pinned}</div>}
      <ol ref={listRef} onScroll={(e) => { const el = e.currentTarget; setPaused(el.scrollHeight - el.scrollTop - el.clientHeight > 40); }} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-3 text-sm" aria-live="polite" aria-relevant="additions">
        {msgs.map((m) => (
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
        <Button type="submit" disabled={!text.trim()}>Chat</Button>
      </form>
    </section>
  );
}
