import { LiveGrid } from "@/components/LiveGrid";
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { categories } from "@/data/categories";
import { streamers } from "@/data/streamers";
import { CategoryCard, PageTitle, categoryStats, EmptyState } from "@/components/xp";
import { Tabs, TabsContent, TabsList, TabsTrigger, PillTabsList, PillTabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const GROUPS = ["All", "Games", "Casino", "IRL", "Sports"];

export default function Browse() {
  usePageMeta("Browse", "Browse 20 categories of live streams: esports, slots, IRL, marble racing and more.");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "categories" ? "categories" : "live"; // live streams first: that is what people come for
  const [group, setGroup] = React.useState("All");
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState("viewers");

  const cats = categories
    .filter((c) => (group === "All" || c.group === group) && c.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === "az" ? a.name.localeCompare(b.name) : sort === "followers" ? b.followers - a.followers : categoryStats(b.slug).viewers - categoryStats(a.slug).viewers));
  const pills = (
    <Tabs value={group} onValueChange={setGroup}>
      <PillTabsList aria-label="Kind of stream">{GROUPS.map((g) => <PillTabsTrigger key={g} value={g}>{g}</PillTabsTrigger>)}</PillTabsList>
    </Tabs>
  );

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-8">
      <PageTitle title="Streams" />
      <Tabs value={tab} onValueChange={(v) => setParams(v === "categories" ? { tab: "categories" } : {})} className="mt-4">
        <TabsList>
          <TabsTrigger value="live">Live now <span className="font-mono text-xs text-muted-foreground">{streamers.filter((s) => s.live).length}</span></TabsTrigger>
          <TabsTrigger value="categories">Categories <span className="font-mono text-xs text-muted-foreground">{categories.length}</span></TabsTrigger>
        </TabsList>
        <TabsContent value="categories">
          <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            {pills}
            <div className="ml-auto flex items-center gap-3 max-sm:ml-0 max-sm:w-full">
              <div className="relative w-52 max-sm:flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a category" aria-label="Find a category" className="pl-9" />
              </div>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger aria-label="Sort categories" className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="viewers">Most watched</SelectItem>
                  <SelectItem value="followers">Most followed</SelectItem>
                  <SelectItem value="az">A to Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {cats.length ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">{cats.map((c) => <CategoryCard key={c.slug} c={c} />)}</div>
          ) : <EmptyState title="No categories match" body="Try a shorter search, or switch the group filter back to All." />}
        </TabsContent>
        <TabsContent value="live">
          <LiveGrid lead={pills} group={group} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
