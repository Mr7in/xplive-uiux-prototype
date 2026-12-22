/**
 * Control deck (/control/:handle): the one screen a streamer needs while playing.
 * Same layout on a phone and on a second monitor: a strip that says what to do now, then three lanes
 * (Ask, Open now, Results). Chat sits beside the lanes on a wide screen and behind a switch on a phone.
 * Replaces the earlier companion app (tabs, hold buttons, lock screen, evidence-clip wait).
 * PLACEHOLDER: auth scoped to the channel (owner, later mods).
 */
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ExternalLink, Eye, EyeOff, LogOut, Smartphone } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { accounts, useStore } from "@/lib/store";
import { streamerByHandle, type Streamer } from "@/data/streamers";
import { ChannelAvatar, LiveBadge } from "@/components/xp";
import { LogoMark } from "@/components/brand/Logo";
import { DeckBoard, DeckClock, NowStrip, useDeck } from "@/components/deck";
import { StreamChat } from "@/components/StreamChat";
import { useMedia } from "@/lib/useMedia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, compact } from "@/lib/utils";

/* ───────────────────────── login ───────────────────────── */

function CompanionLogin({ s }: { s: Streamer }) {
  const { user, signIn, signOut } = useStore();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const wrongUser = user && user.channel !== s.handle;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) return setError("Enter the email you log in to xp.live with.");
    if (password.length < 6) return setError("Passwords are at least 6 characters.");
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      const acc = accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
      if (!acc) return setError("That email and password don’t match an account.");
      if (acc.channel !== s.handle) return setError(`This account doesn’t own ${s.name}. Only the channel owner can use these controls.`);
      signIn(acc.email);
      toast.success("Control deck unlocked");
    }, 350);
  };

  return (
    <div className="grid min-h-[100dvh] place-items-center bg-background px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2 text-sm text-label"><LogoMark size={28} /> Control deck</div>
        <div className="flex items-center gap-3">
          <ChannelAvatar s={s} size={56} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-extrabold">{s.name}</h1>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">{s.live ? <><LiveBadge /> {compact(s.viewers)} watching</> : "Offline"}</p>
          </div>
        </div>
        <p className="mt-5 text-label">Log in to ask questions and post results from this screen while you play.</p>

        {wrongUser && (
          <div className="mt-5 rounded-xl border bg-card p-4 text-sm">
            <p>You’re logged in as <b>{user!.name}</b>, which doesn’t own this channel.</p>
            <button type="button" onClick={signOut} className="mt-2 font-semibold underline underline-offset-2">Log out and switch account</button>
          </div>
        )}

        <form onSubmit={submit} className="mt-6 grid gap-4" noValidate>
          <div className="grid gap-2">
            <Label htmlFor="c-email">Email</Label>
            <Input id="c-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="c-pass">Password</Label>
            <div className="relative">
              <Input id="c-pass" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 pr-11 text-base" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:text-foreground" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral-soft">{error}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? "Checking…" : "Open control deck"}</Button>
        </form>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          This link belongs to {s.name}. Anyone else who opens it only sees this screen. You can sign devices out in Studio › Control deck.
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────── deck ───────────────────────── */

function Deck({ s }: { s: Streamer }) {
  const { signOut } = useStore();
  const d = useDeck(s.handle);
  const lanes = useMedia("(min-width: 768px)");
  const wide = useMedia("(min-width: 1280px)");
  const [view, setView] = React.useState<"questions" | "chat">("questions");

  // A question just closed: buzz the phone and bring the result card into view.
  const seen = React.useRef(d.todo.length);
  React.useEffect(() => {
    if (d.todo.length > seen.current) {
      try { navigator.vibrate?.([60, 40, 60]); } catch { /* not supported */ }
      setView("questions");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    seen.current = d.todo.length;
  }, [d.todo.length]);

  const chat = <StreamChat handle={s.handle} live={s.live} creatorName={s.name} className="h-full min-h-[420px]" />;
  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="flex items-center gap-3 border-b px-4 py-2.5">
        <LogoMark size={24} />
        <ChannelAvatar s={s} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-bold leading-tight">{s.name}</p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">{s.live ? <><LiveBadge /> <span className="font-mono tabular">{compact(s.viewers)}</span> watching</> : "Offline"}</p>
        </div>
        <span className="hidden sm:block"><DeckClock /></span>
        <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to={`/${s.handle}`} target="_blank" rel="noreferrer">Channel <ExternalLink /></Link></Button>
        <Button variant="ghost" size="icon-sm" aria-label="Log out" onClick={() => { signOut(); toast("Logged out of the control deck"); }}><LogOut /></Button>
      </header>

      <div className="sticky top-0 z-20 border-b bg-background px-4 py-2.5">
        <NowStrip handle={s.handle} />
      </div>

      {!wide && (
        <div className="flex gap-1 px-4 pt-3" role="tablist" aria-label="Deck view">
          {(["questions", "chat"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn("h-9 rounded-full px-4 text-sm", view === v ? "bg-foreground font-semibold text-background" : "text-label hover:text-foreground")}>{v === "questions" ? "Questions" : "Chat"}</button>
          ))}
        </div>
      )}

      <main className={cn("px-4 py-4", wide && "grid grid-cols-[minmax(0,1fr)_340px] gap-5")}>
        {(wide || view === "questions") && <DeckBoard handle={s.handle} rail={!lanes} />}
        {(wide || view === "chat") && <aside aria-label="Chat" className={cn(wide ? "sticky top-[84px] h-[calc(100dvh-170px)] self-start" : "h-[calc(100dvh-190px)]")}>{chat}</aside>}
      </main>
    </div>
  );
}

/* ───────────────────────── route ───────────────────────── */

export default function Companion() {
  const { handle = "" } = useParams();
  const { user } = useStore();
  const s = streamerByHandle(handle);
  usePageMeta(s ? `Control deck · ${s.name}` : "Control deck");
  if (!s) {
    return (
      <div className="grid min-h-[100dvh] place-items-center px-6 text-center">
        <div className="max-w-sm">
          <Smartphone className="mx-auto h-10 w-10 text-label" />
          <p className="mt-4 font-display text-2xl font-bold">No control deck at this address</p>
          <p className="mt-1 text-muted-foreground">Check the link in Studio › Control deck.</p>
          <Button asChild variant="secondary" className="mt-6"><Link to="/">Go to xp.live</Link></Button>
        </div>
      </div>
    );
  }
  if (!user || user.channel !== s.handle) return <CompanionLogin s={s} />;
  return <Deck s={s} />;
}
