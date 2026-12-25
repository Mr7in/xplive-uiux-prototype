import { AiMarkIcon } from "@/components/ai";
import * as React from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, CircleHelp, Clapperboard, Compass, Home, ListChecks, LogOut, Menu, MessageSquare, Radio, Search, Settings, Shield, Plus, Timer, Trophy, User, Wallet, LifeBuoy, History } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStore } from "@/lib/store";
import { categories, type CategoryGroup } from "@/data/categories";
import { streamers, streamerByHandle } from "@/data/streamers";
import { ChannelAvatar, categoryStats } from "@/components/xp";
import { RollingNumber } from "@/components/moments";
import { cn, compact, fmtUSD2 } from "@/lib/utils";
import { NETWORK } from "@/lib/chain";
import { ThemeToggle } from "@/lib/theme";
import { useWalletUI } from "@/components/WalletDialogs";
import { notifications } from "@/data/viewer";
import { CreatorTaskBanner, CreatorTaskWatcher, useCreatorNotifications, type TaskNotification } from "@/components/creatorTasks";
import { SignInDialog, useAuthDialog } from "@/components/auth";

/** The main places. Same list, same order, in the desktop left menu and in the phone menu (iteration 17). */
const NAV = [
  { to: "/", label: "Home", icon: Home, mine: false },
  { to: "/browse", label: "Streams", icon: Radio, mine: false },
  { to: "/markets", label: "Open predictions", icon: Timer, mine: false },
  { to: "/my-predictions", label: "My predictions", icon: ListChecks, mine: true },
];

const groups: CategoryGroup[] = ["Games", "Casino", "IRL", "Sports"];

function CategoriesMenu() {
  const [open, setOpen] = React.useState(false);
  const loc = useLocation();
  React.useEffect(() => { setOpen(false); }, [loc.pathname]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors hover:text-foreground", loc.pathname.startsWith("/category") || loc.pathname === "/browse" ? "text-foreground" : "text-label")}>
          Browse <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(760px,calc(100vw-2rem))] p-5">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {groups.map((g) => (
            <div key={g}>
              <p className="mb-2 text-xs font-semibold text-muted-foreground">{g}</p>
              <ul className="space-y-0.5">
                {categories.filter((c) => c.group === g).map((c) => (
                  <li key={c.slug}>
                    <Link to={`/category/${c.slug}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                      <span className="truncate">{c.name}</span>
                      <span className="font-mono text-xs tabular text-muted-foreground">{compact(categoryStats(c.slug).viewers)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end border-t pt-3">
          <Link to="/browse?tab=categories" className="text-sm font-semibold hover:underline">Browse all categories →</Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Header balance: opens Wallet & predictions in one click; animates once when it changes. */
function BalancePill({ balance, onAdd }: { balance: number; onAdd: () => void }) {
  const [flash, setFlash] = React.useState(false);
  const prev = React.useRef(balance);
  React.useEffect(() => {
    if (Math.abs(prev.current - balance) < 0.005) return;
    prev.current = balance;
    setFlash(true);
    const t = window.setTimeout(() => setFlash(false), 1100);
    return () => window.clearTimeout(t);
  }, [balance]);
  return (
    <span className="inline-flex h-9 items-center rounded-lg border text-sm">
      <Link to="/wallet" className="inline-flex h-full items-center gap-1.5 rounded-lg pl-2.5 pr-3 hover:bg-secondary sm:rounded-r-none sm:pl-3 sm:pr-2" aria-label={`Balance ${fmtUSD2(balance)} USDC. Open wallet`}>
        <span className={cn("rounded sm:px-1", flash && "flash")}><RollingNumber value={fmtUSD2(balance)} className="font-semibold" /></span>
        <span className="hidden text-xs text-label lg:inline">USDC</span>
      </Link>
      <button onClick={onAdd} className="hidden h-full w-9 place-items-center rounded-r-lg border-l hover:bg-secondary sm:grid" aria-label="Add funds"><Plus className="h-4 w-4" /></button>
    </span>
  );
}

function SearchBox({ className }: { className?: string }) {
  const nav = useNavigate();
  const [q, setQ] = React.useState("");
  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" className="h-10 border-transparent bg-surface-2 pl-9 hover:border-input" />
    </form>
  );
}

/** Creator to-dos first (they stay unread until done), then the regular feed. */
export function useNotifications() {
  const tasks = useCreatorNotifications();
  const { user } = useStore();
  // A brand-new account has no history, so it has no notifications either.
  const feed = user?.id.startsWith("u-new") ? [] : notifications;
  const list: TaskNotification[] = [...tasks.filter((n) => n.action), ...tasks.filter((n) => !n.action), ...feed];
  return { list, unread: list.filter((n) => !n.read).length };
}

export function NotificationsMenu() {
  const { list, unread } = useNotifications();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications, ${unread} unread`} className="relative">
          <Bell className="h-5 w-5" />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-live px-1 font-mono text-[10px] font-bold text-white">{unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-display font-semibold">Notifications</p>
          <Link to="/notifications" className="text-xs text-label hover:text-foreground">See all</Link>
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {list.slice(0, 7).map((n) => (
            <li key={n.id}>
              <Link to={n.href} className={cn("flex gap-3 border-b px-4 py-3 text-sm last:border-0 hover:bg-secondary", n.action ? "bg-warn-bg" : !n.read && "bg-neon/[0.03]")}>
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.action ? "bg-warn" : n.read ? "bg-transparent" : "bg-lime")} />
                <span className="min-w-0">
                  {n.action && <span className="mb-0.5 block text-xs font-semibold text-warn">Action needed</span>}
                  <span className="block">{n.text}</span>
                  <span className="text-xs text-muted-foreground">{n.when}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function AccountMenu() {
  const { user, signOut } = useStore();
  const nav = useNavigate();
  if (!user) return null;
  const s = user.channel ? streamerByHandle(user.channel) : undefined;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="rounded-full outline-offset-2" aria-label="Account menu">
          <ChannelAvatar s={{ name: user.name, handle: user.channel ?? user.handle, color: s?.color ?? "#b3b9d4", live: false }} size={34} ring={false} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-foreground">
          <span className="block font-display text-sm">{user.name}</span>
          <span className="block font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.channel && <DropdownMenuItem onSelect={() => nav(`/${user.channel}`)}><User /> My channel</DropdownMenuItem>}
        {user.role === "creator" && <DropdownMenuItem onSelect={() => nav("/studio")}><Clapperboard /> Creator Studio</DropdownMenuItem>}
        {user.role === "admin" && <DropdownMenuItem onSelect={() => nav("/admin")}><Shield /> Admin console</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => nav("/wallet")}><Wallet /> Wallet</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav("/my-predictions")}><Trophy /> My predictions</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav("/messages")}><MessageSquare /> Messages</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav("/history")}><History /> Watch history</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav("/settings")}><Settings /> Settings</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav("/support")}><LifeBuoy /> Help &amp; support</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { signOut(); nav("/"); }}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Left menu. On desktop it is on every page and always holds the same things: the main places, who you follow,
 * who else is live. `slim` is the collapsed version of exactly that list: icons and faces, no text.
 * In the phone menu (`places={false}`) the sheet lists the main places itself.
 */
function SideNav({ onNavigate, slim, places = true }: { onNavigate?: () => void; slim?: boolean; places?: boolean }) {
  const { user, follows, markets } = useStore();
  const predictionOpen = new Set(markets.filter((m) => m.status === "open").map((m) => m.handle));
  const [moreFollowed, setMoreFollowed] = React.useState(false);
  const [moreLive, setMoreLive] = React.useState(false);
  const followed = user ? (follows[user.id] ?? []).map((h) => streamerByHandle(h)!).filter(Boolean).sort((a, b) => Number(b.live) - Number(a.live) || b.viewers - a.viewers) : [];
  const followedSet = new Set(followed.map((s) => s.handle));
  // Streams with a prediction open come first, so the left menu leads to something to predict.
  const others = streamers.filter((s) => s.live && !followedSet.has(s.handle)).sort((a, b) => Number(predictionOpen.has(b.handle)) - Number(predictionOpen.has(a.handle)) || b.viewers - a.viewers);

  const item = (active: boolean) => cn("flex items-center rounded-lg", slim ? "h-11 w-11 justify-center" : "h-9 gap-3 px-2 max-lg:h-11", active ? "bg-secondary text-foreground" : "hover:bg-secondary/60");
  const Channel = ({ s }: { s: (typeof streamers)[number] }) => (
    <li>
      <NavLink to={`/${s.handle}`} onClick={onNavigate} title={slim ? s.name : undefined} aria-label={slim ? s.name : undefined} className={({ isActive }) => item(isActive)}>
        <ChannelAvatar s={s} size={slim ? 30 : 24} ring={false} className={cn(!s.live && "opacity-50")} />
        {!slim && <span className={cn("min-w-0 flex-1 truncate", !s.live && "text-muted-foreground")}>{s.name}</span>}
        {!slim && (s.live ? <span className="font-mono text-xs tabular text-muted-foreground"><span className="sr-only">Watching: </span>{compact(s.viewers)}</span> : <span className="sr-only">Offline</span>)}
      </NavLink>
    </li>
  );
  const h = "mb-1.5 px-2 text-xs font-medium text-muted-foreground";
  const more = "mt-1 h-8 px-2 text-xs font-medium text-muted-foreground hover:text-foreground";
  const block = cn("space-y-0.5", slim && "flex flex-col items-center");

  return (
    <nav aria-label={places ? "Main" : "Channels"} className={cn("flex flex-col text-sm", slim ? "items-center gap-3" : "gap-6")}>
      {places && (
        <ul className={block}>
          {NAV.filter((l) => !l.mine || user).map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end={l.to === "/"} title={slim ? l.label : undefined} aria-label={slim ? l.label : undefined} className={({ isActive }) => cn(item(isActive), "font-medium", !isActive && "text-label")}>
                <l.icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />{!slim && l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
      {followed.length > 0 && (
        <section aria-label="Following" className={cn(slim && "border-t pt-3")}>
          {!slim && <h2 className={h}><Link to="/following" onClick={onNavigate} className="hover:text-foreground">Following</Link></h2>}
          <ul className={block}>{followed.slice(0, moreFollowed && !slim ? 20 : 6).map((s) => <Channel key={s.handle} s={s} />)}</ul>
          {!slim && followed.length > 6 && <button onClick={() => setMoreFollowed((v) => !v)} className={more}>{moreFollowed ? "Show less" : "Show more"}</button>}
        </section>
      )}
      <section aria-label="Live now" className={cn(slim && "border-t pt-3")}>
        {!slim && <h2 className={h}>Live now</h2>}
        <ul className={block}>{others.slice(0, moreLive && !slim ? 12 : 6).map((s) => <Channel key={s.handle} s={s} />)}</ul>
        {!slim && <button onClick={() => setMoreLive((v) => !v)} className={more}>{moreLive ? "Show less" : "Show more"}</button>}
      </section>
    </nav>
  );
}

/** Collapsed or not is one choice for the whole site, remembered in this browser. */
function useSlimMenu() {
  const [slim, setSlim] = React.useState(() => { try { return localStorage.getItem("xplive.menu") === "slim"; } catch { return false; } });
  const toggle = () => setSlim((v) => { try { localStorage.setItem("xplive.menu", v ? "full" : "slim"); } catch { /* storage blocked */ } return !v; });
  return [slim, toggle] as const;
}

export default function SiteLayout() {
  const { user, balance } = useStore();
  const { unread } = useNotifications();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const auth = useAuthDialog();
  const walletUI = useWalletUI();
  const loc = useLocation();
  const [slim, toggleSlim] = useSlimMenu();
  React.useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-lime focus:px-3 focus:py-2 focus:text-lime-ink">Skip to content</a>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background px-2 min-[360px]:gap-3 min-[360px]:px-3 md:h-16 md:px-5">
        {/* Desktop: collapses or expands the left menu, on every page. Phones and tablets: opens the menu. */}
        <Button variant="ghost" size="icon" className="hidden lg:inline-flex" aria-expanded={!slim} aria-label={slim ? "Expand menu" : "Collapse menu"} onClick={toggleSlim}><Menu className="h-5 w-5" /></Button>
        <Button variant="ghost" size="icon" className="relative lg:hidden" aria-label={user && unread ? `Open menu, ${unread} unread notifications` : "Open menu"} onClick={() => setMenuOpen(true)}>
          <Menu className="h-5 w-5" />
          {user && unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-live md:hidden" aria-hidden />}
        </Button>
        <Link to="/" aria-label="xp.live home" className="shrink-0 pt-1 min-[360px]:mr-2"><Logo size={30} /></Link>
        <SearchBox className="mx-auto hidden w-full max-w-md lg:block" />
        <div className="ml-auto flex items-center gap-1 min-[360px]:gap-1.5 lg:ml-0">
          <Button asChild variant="ghost" size="icon" className="lg:hidden" aria-label="Search"><Link to="/search"><Search className="h-5 w-5" /></Link></Button>
          {user ? (
            <>
              {user.role === "creator" && <Button asChild variant="outline" size="sm" className="hidden lg:inline-flex"><Link to="/studio"><Clapperboard /> Studio</Link></Button>}
              {user.role === "admin" && <Button asChild variant="outline" size="sm" className="hidden lg:inline-flex"><Link to="/admin"><Shield /> Admin</Link></Button>}
              <BalancePill balance={balance} onAdd={() => walletUI.open("add")} />
              {/* Phones keep only search, wallet and avatar; notifications live in the menu, theme in Settings. */}
              <span className="hidden md:contents"><NotificationsMenu /></span>
              <AccountMenu />
            </>
          ) : (
            <>
              {/* Logged out: the theme icon stays in the header at every width (no Settings page without an account). */}
              <ThemeToggle />
              {/* Log in is visible at every width: on phones it was the only way back into an existing account from the header. */}
              <Button variant="outline" size="sm" className="border-foreground/50 px-2.5 text-foreground hover:border-foreground sm:px-3" onClick={() => auth.open("signin")}>Log in</Button>
              <Button size="sm" className="px-2.5 sm:px-3" onClick={() => auth.open("signup")}>Sign up</Button>
            </>
          )}
        </div>
      </header>

      <div className="flex">
        <aside className={cn("sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 overflow-y-auto border-r py-4 lg:block", slim ? "w-[68px] [scrollbar-width:none]" : "w-60 px-3")}>
          <SideNav slim={slim} />
        </aside>
        {/* Phone menu: full-screen sheet, large rows, account action pinned at the bottom. */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="left" className="w-full max-w-none gap-0 p-0 sm:w-[360px]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="flex h-16 shrink-0 items-center border-b px-4"><Link to="/" onClick={() => setMenuOpen(false)}><Logo size={28} /></Link></div>
            <div className="flex-1 overflow-y-auto px-2 py-3">
              <ul className="border-b pb-3">
                {[...NAV.filter((l) => !l.mine || user).map(({ to, label }) => ({ to, label })), ...(user ? [{ to: "/following", label: "Following" }, { to: "/notifications", label: "Notifications", note: unread ? `${unread} new` : "" }, { to: "/messages", label: "Messages" }, { to: "/wallet", label: "Wallet", note: `${fmtUSD2(balance)} USDC` }] : []), { to: "/how-it-works", label: "How it works" }].map((l) => (
                  <li key={l.to}><NavLink to={l.to} end={l.to === "/"} onClick={() => setMenuOpen(false)} className={({ isActive }) => cn("flex min-h-[52px] items-center justify-between rounded-lg px-3 font-display text-lg font-semibold hover:bg-secondary", isActive ? "text-foreground" : "text-label")}>{l.label}{"note" in l && <span className="font-mono text-sm text-label">{l.note}</span>}</NavLink></li>
                ))}
              </ul>
              <div className="pt-4"><SideNav places={false} onNavigate={() => setMenuOpen(false)} /></div>
            </div>
            {/* Signed in: sign out lives only in the avatar menu (top right). */}
            {!user && (
              <div className="shrink-0 border-t p-4">
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="lg" className="border-foreground/50" onClick={() => { setMenuOpen(false); auth.open("signin"); }}>Log in</Button>
                  <Button size="lg" onClick={() => { setMenuOpen(false); auth.open("signup"); }}>Sign up</Button>
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>

        <main id="main" className="min-w-0 flex-1">
          <CreatorTaskWatcher />
          <CreatorTaskBanner />
          <Outlet />
          <footer className="mt-16 border-t px-5 py-8 text-sm text-muted-foreground md:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3"><Logo size={22} /><span>© 2026 xp.live</span></div>
              <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
                <Link to="/support" className="hover:text-foreground">Help centre</Link>
                <Link to="/legal/terms" className="hover:text-foreground">Terms</Link>
                <Link to="/legal/privacy" className="hover:text-foreground">Privacy</Link>
                <Link to="/legal/responsible-play" className="hover:text-foreground">Responsible play</Link>
                <Link to="/how-it-works" className="hover:text-foreground">How it works</Link>
              </nav>
            </div>
            <p className="mt-4 text-xs">18+ · USDC on {NETWORK.name}{NETWORK.testnet ? " (testnet, no real value)" : ""} · <Link to="/settings" className="underline hover:text-foreground">Set limits</Link></p>
          </footer>
        </main>
      </div>
      <SignInDialog />
    </div>
  );
}
