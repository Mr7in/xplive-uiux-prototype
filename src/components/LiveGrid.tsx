import * as React from "react";
import { streamers } from "@/data/streamers";
import { categories } from "@/data/categories";
import { useStore } from "@/lib/store";
import { channelState } from "@/lib/ledger";
import { StreamCard } from "@/components/xp";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * Live streams with one row of controls: an optional lead (title or group pills), the game (testers
 * chose by game) and "Open predictions only", which is off by default.
 */
export function LiveGrid({ limit, title, lead, exclude, id, query = "", group = "All" }: { limit?: number; title?: string; lead?: React.ReactNode; exclude?: string[]; id?: string; query?: string; group?: string }) {
  const { markets } = useStore();
  const [game, setGame] = React.useState<string>("all");
  // Streaming first: every live channel shows by default; the question filter is opt-in.
  const [onlyOpen, setOnlyOpen] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);

  const live = streamers.filter((s) => s.live && !exclude?.includes(s.handle) && (group === "All" || categories.find(c => c.slug === s.category)?.group === group) && (s.name + " " + s.title).toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.viewers - a.viewers);
  const games = categories
    .map((c) => ({ c, n: live.filter((s) => s.category === c.slug).reduce((a, s) => a + s.viewers, 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.c);
  const list = live.filter((s) => (game === "all" || !games.some((g) => g.slug === game) || s.category === game) && (!onlyOpen || channelState(s.handle, markets).kind === "open"));
  const shown = limit && !showAll ? list.slice(0, limit) : list;

  return (
    <section id={id} aria-label={title ?? "Live streams"}>
      {/* One row of controls: what kind of stream, which game, only the ones with an open prediction. */}
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        {title && <h2 className="font-display text-xl font-semibold">{title} <span className="ml-1 font-mono text-sm font-normal text-muted-foreground">{list.length}</span></h2>}
        {lead}
        <div className="ml-auto flex items-center gap-4 max-sm:ml-0 max-sm:w-full max-sm:justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-label">
            <Switch checked={onlyOpen} onCheckedChange={setOnlyOpen} aria-label="Open predictions only" />
            Open predictions only
          </label>
          <Select value={games.some((g) => g.slug === game) ? game : "all"} onValueChange={setGame}>
            <SelectTrigger aria-label="Game" className="w-36 sm:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All games</SelectItem>
              {games.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      {shown.length ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map((s) => <StreamCard key={s.handle} s={s} />)}</div>
      ) : (
        <div className="border-y py-6">
          <p className="font-medium">No live stream here has an open prediction</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setOnlyOpen(false)}>Show all live streams</Button>
        </div>
      )}
      {limit && list.length > limit && !showAll && <div className="mt-8 flex justify-center"><Button variant="outline" onClick={() => setShowAll(true)}>Show all {list.length} streams</Button></div>}
    </section>
  );
}
