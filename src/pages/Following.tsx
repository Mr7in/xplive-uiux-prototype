import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { streamerByHandle } from "@/data/streamers";
import { ChannelAvatar, EmptyState, PageTitle, SectionHeader, StreamCard } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { useAuthDialog } from "@/components/auth";

export default function Following() {
  usePageMeta("Following");
  const { user, follows } = useStore();
  const auth = useAuthDialog();
  if (!user)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState icon={Heart} title="Log in to see who you follow" body="Follow creators to get go-live alerts and see their predictions first." action={<Button onClick={() => auth.open("signin")}>Log in</Button>} />
      </div>
    );
  const list = (follows[user.id] ?? []).map((h) => streamerByHandle(h)!).filter(Boolean);
  const live = list.filter((s) => s.live).sort((a, b) => b.viewers - a.viewers);
  const offline = list.filter((s) => !s.live);
  return (
    <div className="mx-auto max-w-[1600px] space-y-8 px-4 py-8 md:px-8">
      <PageTitle title="Following" />
      <section>
        {live.length ? <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{live.map((s) => <StreamCard key={s.handle} s={s} />)}</div>
          : <EmptyState title="None of your channels are live" body="We’ll notify you the moment one goes live." action={<Button asChild variant="secondary"><Link to="/browse?tab=live">Find someone live</Link></Button>} />}
      </section>
      <section>
        <SectionHeader title="Offline" />
        <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {offline.map((s) => (
            <Link key={s.handle} to={`/${s.handle}`} className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 hover:bg-secondary/60">
              <ChannelAvatar s={s} size={36} ring={false} />
              <span className="truncate font-medium">{s.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
