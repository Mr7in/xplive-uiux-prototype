import { Link } from "react-router-dom";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/xp";
import { Button } from "@/components/ui/button";
import { DeckBoard } from "@/components/deck";

export default function StudioPredictions() {
  usePageMeta("My questions · Studio");
  const { user } = useStore();
  const handle = user?.channel ?? "";
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="My questions" description="Ask, watch and post results. The control deck is this same board for your phone or second screen."
        actions={<Button asChild variant="outline"><Link to={`/control/${handle}`}>Open control deck</Link></Button>} />
      {/* Asking and posting results live on the control deck, so there is one place to run questions. */}
      <DeckBoard handle={handle} />
    </div>
  );
}
