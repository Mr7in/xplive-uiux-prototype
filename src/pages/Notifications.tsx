import * as React from "react";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useNotifications } from "@/layouts/SiteLayout";
import { useCreatorTasks } from "@/components/creatorTasks";
import { PageTitle, EmptyState } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { Tabs, PillTabsList, PillTabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export default function Notifications() {
  usePageMeta("Notifications");
  const [kind, setKind] = React.useState("All");
  const [read, setRead] = React.useState(false);
  const { list: all } = useNotifications();
  const { isCreator } = useCreatorTasks();
  const kinds = isCreator ? ["All", "To do", "Your questions", "Predictions", "Go-live", "Mentions"] : [];
  const list = all.filter((n) => kind === "All" || n.kind === kind);
  return (
    <div className="mx-auto max-w-[720px] px-4 py-8 md:px-8">
      <PageTitle title="Notifications" actions={<Button variant="ghost" size="sm" className="text-label" onClick={() => setRead(true)}>Mark all read</Button>} />
      {kinds.length > 0 && <Tabs value={kind} onValueChange={setKind} className="mt-6"><PillTabsList>{kinds.map((k) => <PillTabsTrigger key={k} value={k}>{k}</PillTabsTrigger>)}</PillTabsList></Tabs>}
      {list.length ? (
        <ul className="-mx-2 mt-5">
          {list.map((n) => (
            <li key={n.id}>
              <Link to={n.href} className="flex gap-3 rounded-lg px-2 py-3 hover:bg-secondary/60">
                <span className={cn("mt-2 h-2 w-2 shrink-0 rounded-full", n.action ? "bg-warn" : !n.read && !read ? "bg-lime" : "bg-transparent")} aria-hidden="true" />
                <span className="min-w-0 flex-1">{n.action && <span className="block text-xs font-semibold text-warn">Action needed</span>}<span className="block">{n.text}</span><span className="text-xs text-muted-foreground">{n.when}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <div className="mt-5"><EmptyState icon={Bell} title="You’re all caught up" /></div>}
    </div>
  );
}
