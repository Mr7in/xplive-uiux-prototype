import * as React from "react";
import { streamers } from "@/data/streamers";
import { categories } from "@/data/categories";
import { StreamCard } from "@/components/xp";
import { Button } from "@/components/ui/button";

/** Live streams, most watched first. `filter` is "all", a group ("group:Casino") or a category slug. */
export function LiveGrid({ limit, title, exclude, filter = "all" }: { limit?: number; title?: string; exclude?: string[]; filter?: string }) {
  const [showAll, setShowAll] = React.useState(false);
  const group = filter.startsWith("group:") ? filter.slice(6) : null;
  const list = streamers
    .filter((s) => s.live && !exclude?.includes(s.handle))
    .filter((s) => filter === "all" || (group ? categories.find((c) => c.slug === s.category)?.group === group : s.category === filter))
    .sort((a, b) => b.viewers - a.viewers);
  const shown = limit && !showAll ? list.slice(0, limit) : list;
  return (
    <section aria-label={title ?? "Live streams"}>
      {title && <h2 className="mb-4 font-display text-xl font-semibold">{title}</h2>}
      <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map((s) => <StreamCard key={s.handle} s={s} />)}</div>
      {shown.length < list.length && <div className="mt-10 flex justify-center"><Button variant="outline" onClick={() => setShowAll(true)}>Show more</Button></div>}
    </section>
  );
}
