import { Link, useParams } from "react-router-dom";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { usePageMeta } from "@/lib/meta";
import { categoryBySlug } from "@/data/categories";
import { streamersInCategory } from "@/data/streamers";
import { BoxArt } from "@/components/brand/BoxArt";
import { ChannelAvatar, EmptyState, SectionHeader, StreamCard, categoryStats } from "@/components/xp";
import { OpenPredictionsList } from "@/components/predict";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { useRequireAuth } from "@/components/auth";
import { compact } from "@/lib/utils";
import NotFound from "./NotFound";

export default function Category() {
  const { slug = "" } = useParams();
  const c = categoryBySlug(slug);
  usePageMeta(c?.name, c?.description);
  const { markets } = useStore();
  const guard = useRequireAuth();
  if (!c) return <NotFound />;
  const list = streamersInCategory(c.slug);
  const live = list.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
  const offline = list.filter((s) => !s.live);
  const st = categoryStats(c.slug);
  const hasOpen = markets.some((m) => m.status === "open" && list.some((s) => s.handle === m.handle));

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-8">
      <div>
        <div className="flex items-end gap-5 max-sm:flex-wrap">
          <div className="w-24 shrink-0 overflow-hidden rounded-lg sm:w-32"><div className="aspect-[3/4]"><BoxArt c={c} /></div></div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[28px] font-semibold leading-8 md:text-[40px] md:leading-[44px]">{c.name}</h1>
            <p className="mt-2 text-label"><span className="font-mono tabular text-foreground">{compact(st.viewers)}</span> watching{c.adult && " · 18+, gamble responsibly"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => guard(() => toast.success(`Following ${c.name}`))}><Heart /> Follow</Button>
          </div>
        </div>
      </div>

      <section className="mt-10">
        {live.length ? <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{live.map((s) => <StreamCard key={s.handle} s={s} />)}</div>
          : <EmptyState title={`Nobody is live in ${c.name} right now`} body="Follow the category and we’ll tell you when someone goes live." />}
      </section>

      {hasOpen && (
        <section className="mt-12 max-w-[720px]">
          <SectionHeader title="Open predictions" />
          <OpenPredictionsList only={list.map((s) => s.handle)} />
        </section>
      )}

      {offline.length > 0 && (
        <section className="mt-12">
          <SectionHeader title="Offline" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {offline.map((s) => (
              <Link key={s.handle} to={`/${s.handle}`} className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 hover:bg-secondary/60">
                <ChannelAvatar s={s} size={36} ring={false} />
                <span className="truncate font-medium">{s.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
