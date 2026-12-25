import * as React from "react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { usePageMeta } from "@/lib/meta";
import { useMedia } from "@/lib/useMedia";
import { streamers, streamerByHandle, type Streamer } from "@/data/streamers";
import { PredictionDock, OpenPredictionsList } from "@/components/predict";
import { LiveGrid } from "@/components/LiveGrid";
import { LivePlayer } from "@/components/LivePlayer";
import { ChannelAvatar, SectionHeader, StreamThumb, ViewerCount } from "@/components/xp";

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
  const s = featured[i];
  return (
    <section aria-labelledby="hero-title" className="-mx-4 md:mx-0">
      <h1 id="hero-title" className="sr-only">Featured live stream</h1>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_272px]">
        <div className="min-w-0 overflow-hidden bg-card md:rounded-xl">
          <Link to={`/${s.handle}`} className="group relative block bg-black" aria-label={`Watch ${s.name}: ${s.title}`}>
            <LivePlayer key={s.handle} s={s} className="rounded-none">
              <span className="absolute left-3 top-3 rounded-sm bg-black/80 px-2 py-0.5 text-white md:left-4 md:top-4"><ViewerCount n={s.viewers} className="text-xs" /></span>
              {/* Who is on, bottom left, the way a broadcast names the person on screen. */}
              <span className="absolute bottom-3 left-3 flex max-w-[70%] items-center gap-2 rounded-lg bg-black/80 py-1.5 pl-1.5 pr-3 text-white md:bottom-4 md:left-4">
                <ChannelAvatar s={s} size={28} ring={false} />
                <span className="truncate text-sm font-medium">{s.name}</span>
              </span>
            </LivePlayer>
          </Link>
          <PredictionDock key={s.handle} handle={s.handle} />
        </div>
        <ul className="hidden grid-cols-5 gap-4 md:grid xl:grid-cols-1 xl:content-between xl:gap-3" aria-label="More live streams">
          {featured.map((x, k) => k !== i && (
            <li key={x.handle}>
              <button type="button" onClick={() => setI(k)} className="group block w-full text-left xl:grid xl:grid-cols-[152px_minmax(0,1fr)] xl:items-center xl:gap-3" aria-label={`Show ${x.name}`}>
                <StreamThumb s={x} className="rounded-md ring-1 ring-transparent transition-shadow group-hover:ring-foreground/40" />
                <span className="block min-w-0 max-xl:mt-2">
                  <span className="block truncate text-sm font-medium leading-5">{x.name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Home (iteration 16): one stream, more streams, a few open predictions. No stream appears twice. */
export default function Home() {
  usePageMeta(undefined);
  const { user, follows } = useStore();
  const featured = useFeatured();
  const phone = useMedia("(max-width: 767px)");
  const followedLive = (user ? follows[user.id] ?? [] : []).map((h) => streamerByHandle(h)!).filter((s) => s?.live).sort((a, b) => b.viewers - a.viewers);
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 px-4 pb-6 md:gap-14 md:px-6 md:pt-6">
      <Hero featured={featured} />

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

      <LiveGrid title="Live now" limit={phone ? 4 : 8} exclude={phone ? [featured[0]?.handle, ...followedLive.map((s) => s.handle)] : featured.map((s) => s.handle)} />

      <section className="max-w-[720px]">
        <SectionHeader title="Open predictions" href="/markets" />
        <OpenPredictionsList limit={phone ? 3 : 5} />
      </section>
    </div>
  );
}
