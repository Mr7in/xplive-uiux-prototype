import { OpenPredictionsList } from "@/components/predict";
import * as React from "react";
import { useAuthDialog } from "@/components/auth";
import { useSearchParams } from "react-router-dom";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { pool, type Market, type MarketStatus as MStatus } from "@/data/markets";
import { Link } from "react-router-dom";
import { clock, ledgerStats, paidAt, settledAt, when, winners } from "@/lib/ledger";
import { ResolutionBlock } from "@/components/trust";
import { AiBadge, aiChecking, aiFlagged } from "@/components/ai";
import { categories, categoryBySlug } from "@/data/categories";
import { streamerByHandle } from "@/data/streamers";
import { EmptyState, MarketCard, MarketStatus, PageTitle } from "@/components/xp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { compact, fmt, fmtUSD2 } from "@/lib/utils";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MyPredictions } from "@/components/myPredictions";
import { CreatorQuestions, useCreatorTasks, type TaskGroup } from "@/components/creatorTasks";

const TABS: { v: MStatus; label: string; empty: string }[] = [
  { v: "open", label: "Open", empty: "No questions are open right now. They appear here the moment a creator asks one." },
  { v: "awaiting", label: "Awaiting result", empty: "Nothing is waiting on a result." },
  { v: "settled", label: "Settled", empty: "No settled predictions yet" },
  { v: "voided", label: "Voided", empty: "No voided questions." },
];

/** Predictions (iteration 11): every open question on xp.live, one card each. A card opens its stream. */
export default function Markets() {
  usePageMeta("Open predictions", "Every open yes or no prediction on xp.live.");
  const { markets } = useStore();
  const [results, setResults] = React.useState(false);
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-6">
      <PageTitle title="Open predictions" />
      <div className="mt-6"><OpenPredictionsList /></div>
      {/* Public results stay available for anyone who wants to check them, but out of the way. */}
      <Button variant="outline" className="mt-8" aria-expanded={results} onClick={() => setResults(!results)}>{results ? "Hide results" : "Recent results"}</Button>
      {results && <div className="mt-4"><Ledger rows={markets.filter((m) => m.status === "settled").sort((a, b) => settledAt(b) - settledAt(a)).slice(0, 8)} /></div>}
    </div>
  );
}

/** My predictions: the viewer's own list. Logged out, it asks to log in. */
export function MyPredictionsPage() {
  usePageMeta("My predictions", "Your predictions and where your money is.");
  const { user } = useStore();
  const auth = useAuthDialog();
  const [params, setParams] = useSearchParams();
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-6">
      <PageTitle title="My predictions" />
      {user
        ? <MyPredictions group={params.get("group")} onGroup={(g) => setParams({ group: g })} />
        : <EmptyState icon={Trophy} title="Log in to see your predictions" action={<Button onClick={() => auth.open("signin")}>Log in</Button>} />}
    </div>
  );
}

/** Public ledger of settled questions. PLACEHOLDER: aggregates from settled questions and payouts. */
function Ledger({ rows }: { rows: Market[] }) {
  const [open, setOpen] = React.useState<string | null>(null);
  if (!rows.length) return <EmptyState icon={Trophy} title="No settled predictions yet" />;
  return (
    <div className="overflow-x-auto border-y">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr><th className="px-4 py-2.5 font-medium">Prediction</th><th className="px-3 py-2.5 font-medium">Settled by</th><th className="px-3 py-2.5 font-medium">Result</th><th className="px-3 py-2.5 text-right font-medium">Pool</th><th className="px-3 py-2.5 text-right font-medium">Winners paid</th><th className="px-4 py-2.5 text-right font-medium">Paid</th></tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((m) => {
            const s = streamerByHandle(m.handle);
            const paid = paidAt(m);
            const isOpen = open === m.id;
            return (
              <React.Fragment key={m.id}>
                <tr className="cursor-pointer hover:bg-secondary/40" onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen}>
                  <td className="px-4 py-3"><span className="font-medium">{m.question}</span></td>
                  <td className="whitespace-nowrap px-3 py-3"><Link to={`/${m.handle}`} onClick={(e) => e.stopPropagation()} className="text-label hover:text-foreground">{m.settledByMod ?? s?.name}</Link>{m.settledByMod && <span className="text-xs text-muted-foreground"> (mod)</span>} <span className="font-mono text-xs text-muted-foreground">{clock(settledAt(m))}</span><span className="mt-1 block"><AiBadge size="sm" checking={aiChecking(m)} flagged={aiFlagged(m)} /></span></td>
                  <td className="px-3 py-3"><MarketStatus m={m} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular">{fmtUSD2(pool(m))}</td>
                  <td className="px-3 py-3 text-right font-mono tabular">{m.dispute || aiFlagged(m) ? "held" : fmt(winners(m))}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-muted-foreground">{m.dispute || aiFlagged(m) ? "On hold" : paid ? when(paid) : "Paying"}</td>
                </tr>
                {isOpen && <tr><td colSpan={6} className="px-4 pb-4"><ResolutionBlock m={m} /></td></tr>}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
