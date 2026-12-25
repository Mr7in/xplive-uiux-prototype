import { PredictionDock, OpenPredictionsList } from "@/components/predict";
import * as React from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { usePageMeta } from "@/lib/meta";
import { streamers, streamerByHandle, type Streamer } from "@/data/streamers";
import { categories, categoryBySlug } from "@/data/categories";
import { paidOut, winners } from "@/lib/ledger";
import { LiveGrid } from "@/components/LiveGrid";
import { LivePlayer } from "@/components/LivePlayer";
import { useMedia } from "@/lib/useMedia";
import { CategoryCard, ChannelAvatar, LiveBadge, SectionHeader, StreamCard, StreamThumb, ViewerCount, categoryStats } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { cn, compact, compactUSDC, fmt } from "@/lib/utils";

/**
 * Hero (iteration 14): one live stream with its prediction attached to the bottom edge, and the next five
 * live streams stacked beside it. Picking one puts it on the main screen. The prediction can be placed right here.
 * PLACEHOLDER: GET /featured (editorial or ranked list of live channels).
 */
function useFeatured() {
  const { markets } = useStore();
  return React.useMemo(
    () => {
      const live = streamers.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
      const asking = live.filter((s) => markets.some((m) => m.handle === s.handle && m.status === "open" && (m.secondsLeft ?? 0) > 240));
      return [...asking, ...live.filter((s) => !asking.includes(s))].slice(0, 6);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
}

function Hero({ featured }: { featured: Streamer[] }) {
  const [i, setI] = React.useState(0);
  const n = featured.length;
  const s = featured[i];
  const go = (d: number) => setI((v) => (v + d + n) % n);
  return (
    <section aria-labelledby="hero-title" className="-mx-4 md:mx-0">
      <h1 id="hero-title" className="sr-only">Featured live stream</h1>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_272px]">
        <div className="min-w-0 overflow-hidden bg-card md:rounded-xl">
          <Link to={`/${s.handle}`} className="group relative block bg-black" aria-label={`Watch ${s.name}: ${s.title}`}>
            <LivePlayer key={s.handle} s={s} className="rounded-none">
              <span className="absolute left-3 top-3 flex items-center gap-2 md:left-4 md:top-4"><LiveBadge /><span className="rounded-sm bg-black/80 px-2 py-0.5 text-white"><ViewerCount n={s.viewers} dot={false} className="text-xs" /></span></span>
              {/* Who is on, bottom left, the way a broadcast names the person on screen. */}
              <span className="absolute bottom-4 left-4 hidden max-w-[70%] items-center gap-3 rounded-lg bg-black/80 py-2 pl-2 pr-4 text-white md:flex">
                <ChannelAvatar s={s} size={36} ring={false} />
                <span className="min-w-0"><span className="block truncate font-medium leading-5">{s.name}</span><span className="block truncate text-sm leading-5 text-white/75">{categoryBySlug(s.category)?.name}</span></span>
              </span>
            </LivePlayer>
          </Link>
          <PredictionDock key={s.handle} handle={s.handle} />
          <div className="flex items-center gap-3 border-t px-4 py-3 md:hidden">
            <Link to={`/${s.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
              <ChannelAvatar s={s} size={36} ring={false} />
              <span className="min-w-0"><span className="block truncate font-medium leading-5">{s.name}</span><span className="block truncate text-sm leading-5 text-label">{categoryBySlug(s.category)?.name}</span></span>
            </Link>
            <Button size="icon" variant="secondary" onClick={() => go(-1)} aria-label="Previous stream"><ChevronLeft /></Button>
            <Button size="icon" variant="secondary" onClick={() => go(1)} aria-label="Next stream"><ChevronRight /></Button>
          </div>
        </div>
        <ul className="hidden grid-cols-5 gap-4 md:grid xl:grid-cols-1 xl:content-between xl:gap-3" aria-label="More live streams">
          {featured.map((x, k) => k !== i && (
            <li key={x.handle}>
              <button type="button" onClick={() => setI(k)} className="group block w-full text-left xl:grid xl:grid-cols-[152px_minmax(0,1fr)] xl:items-center xl:gap-3" aria-label={`Show ${x.name}`}>
                <StreamThumb s={x} className="rounded-md ring-1 ring-transparent transition-shadow group-hover:ring-foreground/40" />
                <span className="block min-w-0 max-xl:mt-2">
                  <span className="block truncate text-sm font-medium leading-5">{x.name}</span>
                  <span className="block truncate text-xs leading-4 text-muted-foreground">{categoryBySlug(x.category)?.name}</span>
                  <span className="mt-1 block text-label"><ViewerCount n={x.viewers} /></span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Home() {
  usePageMeta(undefined);
  const { user, follows, markets } = useStore();
  const featured = useFeatured();
  const phone = useMedia("(max-width: 767px)");
  const followed = user ? (follows[user.id] ?? []).map((h) => streamerByHandle(h)!).filter(Boolean) : [];
  const followedLive = followed.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
  const followedOffline = followed.filter((s) => !s.live);

  const justSettled = markets.filter((m) => m.status === "settled").sort((a, b) => (a.settledMinsAgo ?? 0) - (b.settledMinsAgo ?? 0)).slice(0, 5);

  const topCats = [...categories].sort((a, b) => categoryStats(b.slug).viewers - categoryStats(a.slug).viewers).slice(0, 7);
  const suggested = streamers.filter((s) => !followed.includes(s)).sort((a, b) => b.followers - a.followers).slice(0, 6);

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 pb-6 md:gap-12 md:px-6 md:pt-6">
      <Hero featured={featured} />

      {user && followedLive.length > 0 && (
        <section>
          <SectionHeader title="Following" href="/following" count={followedLive.length} />
          {/* Phones: a compact avatar row instead of four full-width cards. */}
          <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 pt-1 md:hidden">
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

      <LiveGrid title="More live now" exclude={[featured[0]?.handle, ...followedLive.slice(0, phone ? 99 : 4).map((s) => s.handle)]} limit={phone ? 4 : 8} />

      {/* Streams lead; open predictions are a short dense list under them, with the latest results beside it. */}
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
        <section>
          <SectionHeader title="Open predictions" href="/markets" />
          <OpenPredictionsList limit={phone ? 4 : 6} />
        </section>
        <section className="hidden lg:block">
          <SectionHeader title="Latest results" />
          <ul className="divide-y border-y">
            {justSettled.map((m) => (
              <li key={m.id}>
                <Link to={`/${m.handle}`} className="group block py-3">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium leading-5 group-hover:underline">{m.question}</span>
                    {m.outcome && <span className={cn("shrink-0 text-sm font-semibold", m.outcome === "YES" ? "text-yes" : "text-no")}>{m.outcome === "YES" ? "Yes" : "No"}</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-sm leading-5 text-muted-foreground">{streamerByHandle(m.handle)?.name} · {fmt(winners(m))} winners paid {compactUSDC(paidOut(m))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Desktop only: on phones Browse covers categories, and channel pages cover closing and settled questions. */}
      <section className="hidden md:block">
        <SectionHeader title="Categories" href="/browse?tab=categories" linkLabel="All 20" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {topCats.map((c) => <CategoryCard key={c.slug} c={c} />)}
        </div>
      </section>

      <section className="hidden md:block">
        <SectionHeader title={user ? "Creators you might like" : "Popular creators"} />
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {suggested.map((s) => (
            <Link key={s.handle} to={`/${s.handle}`} className="group flex gap-3">
              <ChannelAvatar s={s} size={40} ring={false} />
              <span className="min-w-0">
                <span className="block font-medium leading-5 group-hover:underline">{s.name}</span>
                <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">{compact(s.followers)} followers · {categoryBySlug(s.category)?.name}</span>
                <span className="mt-1 line-clamp-2 text-sm leading-5 text-label">{s.bio}</span>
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
