import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Bell, BellOff, Check, Flag, Heart, Maximize, Minimize, MoreHorizontal, Pause, Play, Scissors, Settings2, Share2, Volume2, VolumeX, RectangleHorizontal, Gift, CalendarClock } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { streamerByHandle, streamers, type Streamer } from "@/data/streamers";
import { categoryBySlug } from "@/data/categories";
import { LivePlayer, type PlayerHandle } from "@/components/LivePlayer";
import { videoFor } from "@/data/videos";
import { ChannelAvatar, LiveBadge, MarketStatus, StreamThumb, Verified, EmptyState } from "@/components/xp";
import { StreamChat } from "@/components/StreamChat";
import { AskBar } from "@/components/deck";
import { PredictionDock, ChannelPredictions } from "@/components/predict";
import { BellToggle } from "@/components/moments";
import { useMedia } from "@/lib/useMedia";
import { useRequireAuth } from "@/components/auth";
import { useWalletUI } from "@/components/WalletDialogs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { cn, compact, fmt, fmtUSDC, timeLeft } from "@/lib/utils";
import { closedAt, when } from "@/lib/ledger";
import NotFound from "./NotFound";

function Player({ s, theatre, onTheatre, className }: { s: NonNullable<ReturnType<typeof streamerByHandle>>; theatre: boolean; onTheatre: () => void; className?: string }) {
  const [playing, setPlaying] = React.useState(true);
  const [muted, setMuted] = React.useState(true);
  const [full, setFull] = React.useState(false);
  const player = React.useRef<PlayerHandle>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const guard = useRequireAuth();
  const vid = videoFor(s.handle);
  const togglePlay = () => { if (playing) player.current?.pause(); else player.current?.play(); setPlaying(!playing); };
  const toggleMute = () => { if (muted) player.current?.unmute(); else player.current?.mute(); setMuted(!muted); };
  React.useEffect(() => { setPlaying(true); setMuted(true); }, [s.handle]);
  React.useEffect(() => {
    const on = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await box.current?.requestFullscreen();
    } catch {
      toast("Fullscreen isn’t available in this window", { description: "Try theatre mode instead." });
    }
  };
  return (
    <div ref={box} className={cn("group relative overflow-hidden bg-black", full ? "flex items-center justify-center" : theatre ? "rounded-none" : "rounded-xl", className)}>
      <LivePlayer ref={player} s={s} className={cn("rounded-none", (full || theatre) && "mx-auto max-h-[calc(100vh-4rem)] w-auto max-w-full", full && "max-h-screen")} onPlaying={setPlaying}>
        {!s.live && (
          <span className="absolute inset-0 grid place-items-center bg-background/85">
            <span className="flex flex-col items-center gap-3 text-center">
              <span className="font-display text-2xl font-semibold">{s.name} is offline</span>
              <span className="flex items-center gap-1.5 text-sm text-label"><CalendarClock className="h-4 w-4" /> Usually live {s.schedule}</span>
              <Button variant="outline" onClick={() => guard(() => toast.success(`We’ll notify you when ${s.name} goes live`))}><Bell /> Notify me</Button>
            </span>
          </span>
        )}
      </LivePlayer>
      {s.live && muted && (
        <button onClick={toggleMute} className="absolute right-3 top-3 inline-flex items-center gap-2 rounded-sm bg-black/80 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-black"><VolumeX className="h-4 w-4" /> Unmute</button>
      )}
      {s.live && (
        <>
          <span className="absolute left-3 top-3 flex items-center gap-2"><LiveBadge /><span className="rounded-md bg-black/80 px-2 py-0.5 font-mono text-xs text-white">{Math.floor(s.startedMinsAgo / 60)}:{String(s.startedMinsAgo % 60).padStart(2, "0")}:12</span></span>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-black/75 px-2 py-1.5 text-white opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause /> : <Play />}</Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX /> : <Volume2 />}</Button>
            <span className="ml-1 hidden font-mono text-xs text-white/80 sm:inline">{fmt(s.viewers)} watching</span>
            {vid && <span className="ml-3 hidden text-[11px] text-white/60 lg:inline">Preview footage: {vid.credit} via YouTube</span>}
            <span className="ml-auto" />
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={() => guard(() => toast.success("Clip saved", { description: "Last 30 seconds. Find it under Clips." }))}><Scissors /> Clip</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="text-white hover:bg-white/10" aria-label="Quality"><Settings2 /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64" container={box.current}>
                <DropdownMenuLabel>Quality</DropdownMenuLabel>
                <DropdownMenuItem disabled className="justify-between"><span>Auto</span><Check className="h-4 w-4" /></DropdownMenuItem>
                <p className="px-2 pb-2 text-xs text-muted-foreground">Auto is the only option in this preview. The live player adds 1080p, 720p and 480p.</p>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="icon" className={cn("hidden text-white hover:bg-white/10 xl:inline-flex", theatre && "bg-white/15")} onClick={onTheatre} aria-pressed={theatre} aria-label={theatre ? "Exit theatre mode" : "Theatre mode"}><RectangleHorizontal /></Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={toggleFull} aria-label={full ? "Exit fullscreen" : "Fullscreen"}>{full ? <Minimize /> : <Maximize />}</Button>
          </div>
        </>
      )}
    </div>
  );
}

function TipDialog({ open, onOpenChange, name }: { open: boolean; onOpenChange: (o: boolean) => void; name: string }) {
  const [amt, setAmt] = React.useState(5);
  const [msg, setMsg] = React.useState("");
  const { balance, tip } = useStore();
  const ui = useWalletUI();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tip {name}</DialogTitle>
          <DialogDescription>Paid in USDC from your xp.live wallet ({fmtUSDC(balance)} available). {name} keeps 95%. Your message shows in chat.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Tip amount">
          {[1, 5, 10, 25].map((a) => (
            <button key={a} onClick={() => setAmt(a)} aria-pressed={amt === a} className={cn("h-12 rounded-xl border font-mono font-semibold", amt === a ? "border-neon bg-lime text-lime-ink" : "hover:border-input")}>{fmtUSDC(a)}</button>
          ))}
        </div>
        <Textarea value={msg} onChange={(e) => setMsg(e.target.value.slice(0, 140))} placeholder="Add a message (optional)" aria-label="Message" />
        <p className="text-right font-mono text-xs text-muted-foreground">{msg.length}/140</p>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          {amt > balance ? <Button onClick={() => { onOpenChange(false); ui.open("add"); }}>Add funds to tip</Button> : <Button onClick={() => { tip(name, amt); onOpenChange(false); toast.success(`Tipped ${fmtUSDC(amt)}`, { description: `Thanks for supporting ${name}.` }); }}>Send {fmtUSDC(amt)}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Right rail: chat. Questions, predictions and results are messages in it. The channel owner
 * also gets the ask bar on top.
 */
function Rail({ s, plainQuestions }: { s: Streamer; plainQuestions?: boolean }) {
  const { user } = useStore();
  return (
    <StreamChat handle={s.handle} live={s.live} creatorName={s.name} plainQuestions={plainQuestions} className="h-[min(620px,78vh)] rounded-xl md:h-[640px] xl:h-[calc(100vh-4rem)] xl:rounded-none xl:border-0 xl:bg-transparent"
      pinned={user?.channel === s.handle ? <AskBar handle={s.handle} stack className="border-0 p-0" /> : undefined} />
  );
}

/** Go-live alerts per channel. Following turns them on. PLACEHOLDER: PATCH /follows/:handle { alerts }. */
function useAlerts(userId: string | undefined, handle: string) {
  const key = `xplive.alertsOff.${userId ?? ""}`;
  const read = (): string[] => { try { return JSON.parse(localStorage.getItem(key) ?? "[]"); } catch { return []; } };
  const [off, setOff] = React.useState(read);
  React.useEffect(() => { setOff(read()); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (on: boolean) => {
    const next = on ? off.filter((h) => h !== handle) : [...off, handle];
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage blocked */ }
    setOff(next);
  };
  return [!off.includes(handle), set] as const;
}

export default function Channel() {
  const { handle = "" } = useParams();
  const s = streamerByHandle(handle);
  const cat = s ? categoryBySlug(s.category) : undefined;
  usePageMeta(s ? `${s.name}${s.live ? " is live" : ""}` : undefined, s ? `${s.title} · ${cat?.name}. ${s.bio}` : undefined);
  const { markets, isFollowing, toggleFollow, user } = useStore();
  const guard = useRequireAuth();
  const wide = useMedia("(min-width: 1280px)");
  const [tip, setTip] = React.useState(false);
  const [theatre, setTheatre] = React.useState(false);
  const [alerts, saveAlerts] = useAlerts(user?.id, handle);
  if (!s || !cat) return <NotFound />;

  const mine = markets.filter((m) => m.handle === s.handle);
  const following = isFollowing(s.handle);
  const isOwner = user?.channel === s.handle;
  const similar = streamers.filter((x) => x.category === s.category && x.handle !== s.handle);
  const runs = mine.length > 0;
  const docked = !isOwner && s.live;
  const share = () => { try { navigator.clipboard?.writeText(window.location.href); } catch { /* clipboard blocked */ } toast("Link copied"); };

  const setAlerts = (on: boolean) => { saveAlerts(on); toast(on ? `We’ll tell you when ${s.name} goes live` : `Go-live alerts off for ${s.name}`); };

  const header = (
    <div className="flex items-center gap-3 md:gap-4">
      <ChannelAvatar s={s} size={wide ? 48 : 40} ring={false} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-base font-semibold leading-6 md:text-xl md:leading-7">{s.title}</h1>
        <p className="flex min-w-0 items-center gap-x-2 truncate text-sm leading-5 text-label">
          <span className="font-medium text-foreground">{s.name}</span>
          <span aria-hidden>·</span><Link to={`/category/${cat.slug}`} className="truncate hover:text-foreground">{cat.name}</Link>
          {s.live && <span className="hidden items-center gap-2 sm:inline-flex"><span aria-hidden>·</span><span><span className="font-mono tabular">{fmt(s.viewers)}</span> watching</span></span>}
          <span className="hidden items-center gap-2 lg:inline-flex"><span aria-hidden>·</span><span><span className="font-mono tabular">{compact(s.followers)}</span> followers</span></span>
        </p>
      </div>
      <div className="flex shrink-0 gap-1.5 md:gap-2">
        {isOwner ? (
          <Button asChild variant="outline"><Link to={`/control/${s.handle}`}>Control deck</Link></Button>
        ) : (
          <>
            <Button variant={following ? "outline" : "secondary"} className={cn("max-md:h-9", following ? "max-md:w-9 max-md:px-0" : "max-md:px-3")} aria-label={following ? `Unfollow ${s.name}` : `Follow ${s.name}`} aria-pressed={following}
              onClick={() => guard(() => { toggleFollow(s.handle); toast(following ? `Unfollowed ${s.name}` : `Following ${s.name}`); })}>
              {following ? <><Heart fill="currentColor" /> <span className="hidden md:inline">Following</span></> : <><Heart /> Follow</>}
            </Button>
            {following && <BellToggle on={alerts} onChange={setAlerts} label={`Go-live alerts for ${s.name}`} className="hidden md:inline-flex" />}
            <Button variant="outline" className="max-md:h-9 max-md:w-9 max-md:px-0" aria-label="Tip" onClick={() => guard(() => setTip(true))}><Gift /> <span className="hidden md:inline">Tip</span></Button>
          </>
        )}
        <Button variant="ghost" size="icon" aria-label="Share" className="hidden md:inline-flex" onClick={share}><Share2 /></Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="max-md:h-9 max-md:w-9" aria-label="More"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="md:hidden" onSelect={share}><Share2 /> Share</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => guard(() => toast("Report sent", { description: "Our safety team reviews reports within 24 hours." }))}><Flag /> Report channel</DropdownMenuItem>
            {following && !isOwner && <DropdownMenuItem className="md:hidden" onSelect={() => setAlerts(!alerts)}>{alerts ? <BellOff /> : <Bell />} {alerts ? "Turn off go-live alerts" : "Turn on go-live alerts"}</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  const lower = (
    <Tabs defaultValue={runs ? "predictions" : "about"}>
      <TabsList>
        {runs && <TabsTrigger value="predictions">Earlier predictions</TabsTrigger>}
        <TabsTrigger value="about">About</TabsTrigger>
        <TabsTrigger value="schedule">Schedule</TabsTrigger>
        <TabsTrigger value="videos">Past streams</TabsTrigger>
        <TabsTrigger value="clips">Clips</TabsTrigger>
      </TabsList>
      {runs && <TabsContent value="predictions"><ChannelPredictions handle={s.handle} hideOpen={!isOwner} /></TabsContent>}
      <TabsContent value="about">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="md:col-span-2"><h3 className="mb-2 font-display font-semibold">About {s.name}</h3><p className="text-label">{s.bio}</p><p className="mt-3 text-sm text-muted-foreground">Streams in {s.language} from {s.country}.</p></div>
          <div><h3 className="mb-2 font-display font-semibold">Channel rules</h3><ol className="list-decimal space-y-1 pl-4 text-sm text-label"><li>Be kind to the creator and each other.</li><li>No spam, links or begging for tips.</li><li>Prediction talk is welcome, harassment over results isn’t.</li></ol></div>
        </div>
      </TabsContent>
      <TabsContent value="schedule">
        <div><p className="flex items-center gap-2 font-medium"><CalendarClock className="h-4 w-4" /> {s.schedule}</p><p className="mt-1 text-sm text-muted-foreground">Times shown in the creator’s time zone. </p></div>
      </TabsContent>
      <TabsContent value="videos">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["Yesterday", "3 days ago", "Last week"].map((w, i) => (
            <div key={w}><StreamThumb s={{ ...s, live: true }} frame={((i % 3) + 1) as 1 | 2 | 3}><span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 font-mono text-xs text-white">{2 + i}:1{i}:0{i}</span></StreamThumb><p className="mt-2 font-semibold">{s.title}</p><p className="text-sm text-muted-foreground">{w} · {compact(s.viewers * (3 - i) + 400)} views</p></div>
          ))}
        </div>
      </TabsContent>
      <TabsContent value="clips">
        <EmptyState icon={Scissors} title="No clips yet" body="Viewers can clip the last 30 seconds from the player. Popular clips show up here." />
      </TabsContent>
    </Tabs>
  );

  const rail = <Rail key={s.handle} s={s} plainQuestions />;

  return (
    <div>
      {theatre && wide && <Player s={s} theatre onTheatre={() => setTheatre(false)} />}
      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="mx-auto w-full min-w-0 max-w-[1440px] space-y-5 px-4 py-4 md:px-6 xl:py-5">
          {!(theatre && wide) && <Player s={s} theatre={false} onTheatre={() => setTheatre(true)} className={cn("max-md:sticky max-md:top-14 max-md:z-30 max-md:-mx-4 max-md:-mt-4 max-md:rounded-none", docked && "md:rounded-b-none")} />}
          {/* The prediction dock is part of the picture: no gap between it and the video. */}
          {docked && <PredictionDock handle={s.handle} className={cn("!mt-0 max-md:-mx-4 md:rounded-b-xl", theatre && wide && "md:rounded-t-xl")} />}
          {header}
          {!wide && rail}
          {lower}
          {similar.length > 0 && (
            <div className="border-t pt-5">
              <p className="mb-3 text-sm font-medium text-label">More in {cat.name}</p>
              <div className="flex flex-wrap gap-3">{similar.map((x) => <Link key={x.handle} to={`/${x.handle}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-secondary"><ChannelAvatar s={x} size={28} ring={false} />{x.name}{x.live && <span className="h-1.5 w-1.5 rounded-full bg-live" />}</Link>)}</div>
            </div>
          )}
        </div>
        {wide && <aside className="border-l xl:sticky xl:top-16 xl:self-start" aria-label="Chat">{rail}</aside>}
      </div>
      <TipDialog open={tip} onOpenChange={setTip} name={s.name} />
    </div>
  );
}
