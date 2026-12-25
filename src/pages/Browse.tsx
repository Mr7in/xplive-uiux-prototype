import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { usePageMeta } from "@/lib/meta";
import { categories } from "@/data/categories";
import { streamers } from "@/data/streamers";
import { LiveGrid } from "@/components/LiveGrid";
import { CategoryCard, PageTitle, categoryStats } from "@/components/xp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const GROUPS = ["Games", "Casino", "IRL", "Sports"];

/** Streams (iteration 16): two tabs and one filter. Search is in the header. */
export default function Browse() {
  usePageMeta("Browse", "Browse 20 categories of live streams: esports, slots, IRL, marble racing and more.");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "categories" ? "categories" : "live";
  const [filter, setFilter] = React.useState("all");
  const watched = (slug: string) => categoryStats(slug).viewers;
  const byWatched = [...categories].sort((a, b) => watched(b.slug) - watched(a.slug));
  const liveNow = byWatched.filter((c) => streamers.some((s) => s.live && s.category === c.slug));
  const cats = filter.startsWith("group:") ? byWatched.filter((c) => c.group === filter.slice(6)) : byWatched;
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-8">
      <PageTitle title="Streams" />
      <Tabs value={tab} onValueChange={(v) => { setFilter("all"); setParams(v === "categories" ? { tab: "categories" } : {}); }} className="mt-4">
        <div className="mb-6 flex items-center justify-between gap-4 border-b">
          <TabsList className="border-0">
            <TabsTrigger value="live">Live now</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
          </TabsList>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger aria-label="Filter" className="w-auto min-w-0 gap-2 border-0 px-2 text-label"><SelectValue /></SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">Everything</SelectItem>
              {GROUPS.map((g) => <SelectItem key={g} value={`group:${g}`}>{g === "Games" ? "All games" : g}</SelectItem>)}
              {tab === "live" && liveNow.filter((c) => !GROUPS.includes(c.name)).map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <TabsContent value="categories">
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">{cats.map((c) => <CategoryCard key={c.slug} c={c} />)}</div>
        </TabsContent>
        <TabsContent value="live"><LiveGrid filter={filter} /></TabsContent>
      </Tabs>
    </div>
  );
}
