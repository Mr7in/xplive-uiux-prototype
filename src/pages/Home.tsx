import * as React from "react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { usePageMeta } from "@/lib/meta";
import { useMedia } from "@/lib/useMedia";
import { streamers, streamerByHandle, type Streamer } from "@/data/streamers";
import { PredictionDock, OpenPredictionsList } from "@/components/predict";
import { LiveGrid } from "@/components/LiveGrid";
import { LivePlayer } from "@/components/LivePlayer";
import { StreamChat } from "@/components/StreamChat";
import { categories } from "@/data/categories";
import { CategoryCard, ChannelAvatar, SectionHeader, ViewerCount, categoryStats } from "@/components/xp";

/**
 * Home (iteration 17).
 * Hero: one live stream with its prediction attached and, on desktop, its live chat. The same picture as a stream page,
 * so there is nothing new to learn. Then live streams, open predictions and, on desktop, categories.
 * PLACEHOLDER: GET /featured (editorial or ranked list of live channels).
 */
function useFeatured() {
  const { markets } = useStore();
  return React.useMemo(() => {
    const live = streamers.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
    return live.find((s) => markets.some((m) => m.handle === s.handle && m.status === "open" && (m.secondsLeft ?? 0) > 240)) ?? live[0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Hero({ s }: { s: Streamer }) {
  const chat = useMedia("(min-width: 1280px)");
  return (
    <section aria-label="Featured live stream" className="-mx-4 grid md:mx-0 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-4">
      <h1 className="sr-only">xp.live</h1>
      <div className="min-w-0 overflow-hidden bg-card md:rounded-xl">
        <Link to={`/${s.handle}`} className="relative block bg-black" aria-label={`Watch ${s.name}: ${s.title}`}>
          <LivePlayer s={s} className="rounded-none">
            <span className="absolute left-3 top-3 rounded-sm bg-black/80 px-2 py-0.5 text-white md:left-4 md:top-4"><ViewerCount n={s.viewers} className="text-xs" /></span>
            {/* Who is on, bottom left, the way a broadcast names the person on screen. */}
            <span className="absolute bottom-3 left-3 flex max-w-[70%] items-center gap-2 rounded-lg bg-black/80 py-1.5 pl-1.5 pr-3 text-white md:bottom-4 md:left-4">
              <ChannelAvatar s={s} size={28} ring={false} />
              <span className="truncate text-sm font-medium">{s.name}<span className="hidden font-normal text-white/75 md:inline"> · {s.title}</span></span>
            </span>
          </LivePlayer>
        </Link>
        <PredictionDock handle={s.handle} />
      </div>
      {chat && <div className="relative"><StreamChat handle={s.handle} live={s.live} creatorName={s.name} plainQuestions className="absolute inset-0 rounded-xl border-0" /></div>}
    </section>
  );
}

export default function Home() {
  usePageMeta(undefined);
  const { user, follows } = useStore();
  const featured = useFeatured();
  const phone = useMedia("(max-width: 767px)");
  const followedLive = (user ? follows[user.id] ?? [] : []).map((h) => streamerByHandle(h)!).filter((s) => s?.live).sort((a, b) => b.viewers - a.viewers);
  const topCats = [...categories].sort((a, b) => categoryStats(b.slug).viewers - categoryStats(a.slug).viewers).slice(0, 6);
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 px-4 pb-6 md:gap-12 md:px-6 md:pt-6">
      <Hero s={featured} />

      {/* Phones and tablets only: on wide screens the left menu already lists who you follow. */}
      {followedLive.length > 0 && (
        <section className="lg:hidden" aria-label="Following">
          <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 pt-1">
            {followedLive.map((s) => (
              <li key={s.handle} className="shrink-0">
                <Link to={`/${s.handle}`} className="flex w-16 flex-col items-center gap-2 text-center">
                  <ChannelAvatar s={s} size={56} ring={false} />
                  <span className="w-full truncate text-xs text-label">{s.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <LiveGrid title="Live now" limit={phone ? 4 : 8} exclude={phone ? [featured.handle, ...followedLive.map((s) => s.handle)] : [featured.handle]} />

      <section>
        <SectionHeader title="Open predictions" href="/markets" />
        <OpenPredictionsList limit={phone ? 3 : 4} />
      </section>

      <section className="hidden md:block">
        <SectionHeader title="Categories" href="/browse?tab=categories" />
        <div className="grid grid-cols-6 gap-5">{topCats.map((c) => <CategoryCard key={c.slug} c={c} />)}</div>
      </section>
    </div>
  );
}
