import * as React from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { usePageMeta } from "@/lib/meta";
import { streamers, streamerByHandle } from "@/data/streamers";
import { categories, categoryBySlug } from "@/data/categories";
import { pool, yesPct, type Market } from "@/data/markets";
import { paidOut, winners } from "@/lib/ledger";
import { LiveGrid } from "@/components/LiveGrid";
import { LivePlayer } from "@/components/LivePlayer";
import { QuestionCard } from "@/components/predict";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMedia } from "@/lib/useMedia";
import { CategoryCard, ChannelAvatar, LiveBadge, MarketCard, MarketStatus, SectionHeader, StreamCard, StreamThumb, ViewerCount, Verified, categoryStats } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { cn, compact, compactUSDC, fmt, fmtUSDC, timeLeft } from "@/lib/utils";

/**
 * Hero (iteration 12): one featured live stream, front and centre, with the next and previous ones
 * peeking at the sides, the way Twitch's home does it. The panel beside the player says who it is
 * and carries the stream's open question, so a visitor can predict from the home page.
 * PLACEHOLDER: GET /featured (editorial or ranked list of live channels).
 */
function Hero() {
  const { markets } = useStore();
  const featured = React.useMemo(
    () => {
      const live = streamers.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
      const asking = live.filter((s) => markets.some((m) => m.handle === s.handle && m.status === "open" && (m.secondsLeft ?? 0) > 240));
      return [...asking, ...live.filter((s) => !asking.includes(s))].slice(0, 5);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [i, setI] = React.useState(0);
  const n = featured.length;
  const at = (d: number) => featured[(i + d + n) % n];
  const go = (d: number) => setI((v) => (v + d + n) % n);
  const s = at(0);
  const m = markets.filter((x) => x.handle === s.handle && x.status === "open").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0))[0];
  const cat = categoryBySlug(s.category)!;
  const Side = ({ d }: { d: -1 | 1 }) => (
    <button type="button" onClick={() => go(d)} aria-label={`${d < 0 ? "Previous" : "Next"}: ${at(d).name}`}
      className={cn("absolute top-1/2 z-0 hidden w-[30%] -translate-y-1/2 overflow-hidden rounded-xl opacity-45 transition-opacity hover:opacity-80 lg:block", d < 0 ? "left-0" : "right-0")}>
      <StreamThumb s={at(d)} className="rounded-none" />
    </button>
  );
  const arrow = "grid h-10 w-10 place-items-center rounded-full border bg-background text-foreground hover:bg-secondary";
  return (
    <section aria-labelledby="hero-title" className="relative -mx-4 md:mx-0">
      <h1 id="hero-title" className="sr-only">Featured live stream</h1>
      {n > 1 && <><Side d={-1} /><Side d={1} /></>}

      <div className="relative z-10 mx-auto grid overflow-hidden border-y bg-card md:rounded-2xl md:border lg:w-[76%] lg:grid-cols-[minmax(0,1fr)_300px]">
        <Link to={`/${s.handle}`} className="block self-center bg-black" aria-label={`Watch ${s.name}`}>
          <LivePlayer key={s.handle} s={s} className="rounded-none">
            <span className="absolute left-3 top-3 flex gap-2"><LiveBadge /><span className="rounded-md bg-black/80 px-2 py-0.5 text-white"><ViewerCount n={s.viewers} className="text-xs" /></span></span>
          </LivePlayer>
        </Link>
        <div className="flex min-w-0 flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            <Link to={`/${s.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
              <ChannelAvatar s={s} size={40} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate font-semibold">{s.name} {s.verified && <Verified />}</span>
                <span className="block truncate text-sm text-label">{cat.name}</span>
              </span>
            </Link>
            {/* Phones and tablets have no side cards, so the arrows live here. */}
            {n > 1 && (
              <span className="flex shrink-0 gap-1.5 lg:hidden">
                <Button size="icon-sm" variant="outline" onClick={() => go(-1)} aria-label="Previous featured stream"><ChevronLeft /></Button>
                <Button size="icon-sm" variant="outline" onClick={() => go(1)} aria-label="Next featured stream"><ChevronRight /></Button>
              </span>
            )}
          </div>
          <p className="line-clamp-2 text-sm text-label max-lg:hidden">{s.title}</p>
          {m && <QuestionCard key={m.id} m={m} className="rounded-xl border bg-background p-3 lg:mt-auto" />}
        </div>
      </div>

      {n > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous featured stream" className={cn(arrow, "absolute left-2 top-1/2 z-20 hidden -translate-y-1/2 lg:grid")}><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => go(1)} aria-label="Next featured stream" className={cn(arrow, "absolute right-2 top-1/2 z-20 hidden -translate-y-1/2 lg:grid")}><ChevronRight className="h-5 w-5" /></button>
        </>
      )}
    </section>
  );
}

export default function Home() {
  usePageMeta(undefined);
  const { user, follows, markets } = useStore();
  const phone = useMedia("(max-width: 767px)");
  const followed = user ? (follows[user.id] ?? []).map((h) => streamerByHandle(h)!).filter(Boolean) : [];
  const followedLive = followed.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
  const followedOffline = followed.filter((s) => !s.live);

  const topMarkets = markets.filter((m) => m.status === "open").sort((a, b) => pool(b) - pool(a)).slice(0, 8);
  const closingSoon = markets.filter((m) => m.status === "open").sort((a, b) => (a.secondsLeft ?? 0) - (b.secondsLeft ?? 0)).slice(0, 4);
  const justSettled = markets.filter((m) => m.status === "settled").sort((a, b) => (a.settledMinsAgo ?? 0) - (b.settledMinsAgo ?? 0)).slice(0, 5);

  const topCats = [...categories].sort((a, b) => categoryStats(b.slug).viewers - categoryStats(a.slug).viewers).slice(0, 7);
  const suggested = streamers.filter((s) => !followed.includes(s)).sort((a, b) => b.followers - a.followers).slice(0, 6);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 pb-6 md:gap-12 md:px-8 md:pt-6">
      <Hero />

      {user && followedLive.length > 0 && (
        <section>
          <SectionHeader title="Live channels you follow" href="/following" count={followedLive.length} />
          {/* Phones: a compact avatar row instead of four full-width cards. */}
          <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 md:hidden">
            {followedLive.map((s) => (
              <li key={s.handle} className="shrink-0">
                <Link to={`/${s.handle}`} className="flex w-16 flex-col items-center gap-1.5 text-center">
                  <ChannelAvatar s={s} size={56} />
                  <span className="w-full truncate text-xs font-semibold">{s.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 md:grid lg:grid-cols-3 xl:grid-cols-4">
            {followedLive.slice(0, 4).map((s) => <StreamCard key={s.handle} s={s} />)}
          </div>
        </section>
      )}

      <LiveGrid limit={phone ? 4 : 8} />

      <section>
        <SectionHeader title="Top predictions right now" href="/markets" linkLabel="All predictions" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {topMarkets.slice(0, phone ? 3 : 8).map((m) => <MarketCard key={m.id} m={m} />)}
        </div>
      </section>

      {/* Desktop only: on phones Browse covers categories, and channel pages cover closing and settled questions. */}
      <section className="hidden md:block">
        <SectionHeader title="Categories we think you’ll like" href="/browse" linkLabel="Browse all 20" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {topCats.map((c) => <CategoryCard key={c.slug} c={c} />)}
        </div>
      </section>

      <div className="hidden grid-cols-1 gap-8 md:grid lg:grid-cols-2 [&>*]:min-w-0">
        <section>
          <SectionHeader title="Closing soon" href="/markets" />
          <ul className="divide-y rounded-xl border">
            {closingSoon.map((m) => {
              const s = streamerByHandle(m.handle)!;
              return (
                <li key={m.id}>
                  <Link to={`/${m.handle}`} className="flex items-center gap-3 p-3.5 hover:bg-surface">
                    <ChannelAvatar s={s} size={36} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.question}</span><span className="text-sm text-muted-foreground">{s.name} · {fmt(m.predictors)} predictors</span></span>
                    <span className="font-mono text-sm font-bold tabular">{timeLeft(m.secondsLeft ?? 0)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <SectionHeader title="Just settled" href="/markets?status=settled" />
          <ul className="divide-y rounded-xl border">
            {justSettled.map((m) => {
              const s = streamerByHandle(m.handle)!;
              return (
                <li key={m.id}>
                  <Link to={`/${m.handle}`} className="flex items-center gap-3 p-3.5 hover:bg-surface">
                    <ChannelAvatar s={s} size={36} ring={false} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.question}</span><span className="text-sm text-muted-foreground">{s.name} · {fmt(winners(m))} winners paid {compactUSDC(paidOut(m))}</span></span>
                    <MarketStatus m={m} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="hidden md:block">
        <SectionHeader title={user ? "Creators you might like" : "Popular creators"} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {suggested.map((s) => (
            <Link key={s.handle} to={`/${s.handle}`} className="flex gap-3 rounded-xl border bg-card p-4 hover:border-input">
              <ChannelAvatar s={s} size={52} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">{s.name} {s.verified && <Verified />} {s.live && <LiveBadge className="ml-1 scale-90" />}</span>
                <span className="block text-xs text-muted-foreground">{compact(s.followers)} followers · {categoryBySlug(s.category)?.name}</span>
                <span className="mt-1 line-clamp-2 text-sm text-label">{s.bio}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {user && followedOffline.length > 0 && (
        <section className="hidden md:block">
          <SectionHeader title="Offline channels you follow" href="/following" />
          <div className="flex flex-wrap gap-3">
            {followedOffline.map((s) => (
              <Link key={s.handle} to={`/${s.handle}`} className="flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 hover:border-input">
                <ChannelAvatar s={s} size={32} ring={false} />
                <span className="text-sm"><span className="font-semibold">{s.name}</span> <span className="text-muted-foreground">· {s.schedule}</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
