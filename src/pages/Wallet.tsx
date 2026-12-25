import * as React from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Download, Loader2, PenLine, ShieldCheck, Wallet as WalletIcon } from "lucide-react";
import { usePageMeta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { groupOf, useMyRows } from "@/components/myPredictions";
import { at, when } from "@/lib/ledger";
import { EmptyState, PageTitle } from "@/components/xp";
import { NetworkChip, TxLink, useWalletUI } from "@/components/WalletDialogs";
import { Tabs, TabsContent, TabsList, TabsTrigger, PillTabsList, PillTabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useAuthDialog } from "@/components/auth";
import { NETWORK, short } from "@/lib/chain";
import { RollingNumber } from "@/components/moments";
import { cn, fmtUSD2, fmtUSDC } from "@/lib/utils";

function PayoutAddressCard() {
  const { payoutAddress, setPayoutAddress, verifyPayoutAddress, wallet } = useStore();
  const ui = useWalletUI();
  const [addr, setAddr] = React.useState("");
  const [signing, setSigning] = React.useState(false);
  const valid = /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">Payout address {payoutAddress?.verified && <Badge variant="yes"><ShieldCheck className="h-3 w-3" /> Verified</Badge>}</CardTitle>
        <CardDescription>Where withdrawals are sent. A new address must prove you control it, and a replacement waits 72 hours before taking over.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!payoutAddress ? (
          <>
            <div className="grid gap-2">
              <label htmlFor="payout" className="text-sm font-medium">{NETWORK.name} address</label>
              <Input id="payout" value={addr} onChange={(e) => setAddr(e.target.value.trim())} placeholder="0x…" className="font-mono" />
              <p className="text-xs text-muted-foreground">A USDC address on {NETWORK.name}. Double-check it: transfers can’t be reversed.</p>
              {addr && !valid && <p className="text-xs text-coral-soft">That doesn’t look like a {NETWORK.name} address. It starts with 0x and has 42 characters.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={!valid} onClick={() => { setPayoutAddress(addr); setAddr(""); }}>Add address</Button>
              <Button variant="outline" onClick={() => (wallet ? setPayoutAddress(wallet.address) : ui.open("add"))}><WalletIcon /> {wallet ? "Use my connected wallet" : "Connect a wallet"}</Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <div className="min-w-0 flex-1">
              <p className="break-all font-mono text-sm">{payoutAddress.address}</p>
              <p className="text-xs text-muted-foreground">{payoutAddress.verified ? "Verified · ready for withdrawals" : "Not verified yet: sign a message from this address to prove it’s yours."}</p>
            </div>
            {!payoutAddress.verified ? (
              <Button disabled={signing} onClick={() => { setSigning(true); window.setTimeout(() => { verifyPayoutAddress(); setSigning(false); toast.success("Payout address verified"); }, 1200); }}>
                {signing ? <><Loader2 className="animate-spin" /> Sign in your wallet…</> : <><PenLine /> Verify by signing</>}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => toast("Replacement requested", { description: "The new address takes over in 72 hours." })}>Replace</Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Wallet() {
  usePageMeta("Wallet");
  const { user, balance, positions, transfers, wallet, disconnectWallet, payoutAddress } = useStore();
  const auth = useAuthDialog();
  const myRows = useMyRows();
  const ui = useWalletUI();
  const [kind, setKind] = React.useState("all");
  const [showPayout, setShowPayout] = React.useState(false);
  if (!user) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState icon={WalletIcon} title="Log in to see your wallet" action={<Button onClick={() => auth.open("signin")}>Log in</Button>} /></div>;

  // Same grouping as My predictions, so both pages show the same figure for money tied up in predictions.
  const openRows = myRows.filter((r) => groupOf(r) !== "done");
  const atStake = openRows.reduce((a, r) => a + r.p.amount, 0);
  const posIds = new Set(positions.map((p) => p.id));
  const isKind = (t: (typeof transfers)[number]) => kind === "all" || (kind === "predictions" ? ["prediction", "payout", "refund"].includes(t.kind) : ["deposit", "withdrawal", "faucet"].includes(t.kind));
  const pending = transfers.filter((t) => t.state === "pending");
  const history = transfers.filter((t) => t.state !== "pending" && isKind(t));
  // Plain words for what each line is. The question follows after the dot.
  const what = (label: string) => label.replace(/^Back to you · /, "Won · ").replace(/ \(voided\)$/, "").replace(/^Top-up with (.+) via Circle$/, "Added funds · $1");

  const Row = ({ t }: { t: (typeof transfers)[number] }) => {
    const posId = t.marketId && posIds.has(t.id.slice(2)) ? t.id.slice(2) : null;
    return (
      <li>
        <Link to={posId ? `/predictions/${posId}` : `/tx/${t.txHash}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 py-3 text-sm hover:bg-secondary/40 md:grid-cols-[120px_minmax(0,1fr)_auto]">
          <span className="hidden text-muted-foreground md:block">{t.state === "pending" ? <span className="inline-flex items-center gap-1.5 text-warn"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Pending</span> : when(at(t.minsAgo, t.at))}</span>
          <span className="min-w-0"><span className="line-clamp-2 md:line-clamp-1">{what(t.label)}{t.state === "failed" && <span className="ml-2 text-coral-soft">Failed</span>}</span><span className="block text-xs text-muted-foreground md:hidden">{t.state === "pending" ? "Pending" : when(at(t.minsAgo, t.at))}</span></span>
          <span className={cn("text-right font-mono tabular", t.state === "failed" ? "text-muted-foreground line-through" : t.amount > 0 && "text-neon")}>{t.amount > 0 ? "+" : "−"}{fmtUSD2(Math.abs(t.amount))}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 md:px-8">
      <PageTitle title="Wallet" />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="font-mono text-5xl font-normal tracking-tight tabular"><RollingNumber value={fmtUSD2(balance)} /> <span className="text-lg font-normal text-muted-foreground">USDC</span></p>
          {atStake > 0 && <Link to="/my-predictions" className="mt-2 inline-block text-sm text-label hover:text-foreground">+ <span className="font-mono tabular">{fmtUSD2(atStake)}</span> in {openRows.length} active {openRows.length === 1 ? "prediction" : "predictions"}</Link>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="lg" onClick={() => ui.open("withdraw")}>Withdraw</Button>
          <Button size="lg" onClick={() => ui.open("add")}>Add funds</Button>
        </div>
      </div>

      {pending.length > 0 && (
        <section className="mt-10" aria-labelledby="pend-h">
          <h2 id="pend-h" className="mb-3 font-display text-xl font-semibold">Pending</h2>
          <ul className="divide-y overflow-hidden border-y border-warn/40">{pending.map((t) => <Row key={t.id} t={t} />)}</ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="tx-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="tx-h" className="font-display text-xl font-semibold">History</h2>
          <Tabs value={kind} onValueChange={setKind}><PillTabsList>{[["all", "All"], ["funding", "Deposits and withdrawals"], ["predictions", "Predictions"]].map(([v, l]) => <PillTabsTrigger key={v} value={v}>{l}</PillTabsTrigger>)}</PillTabsList></Tabs>
        </div>
        {history.length
          ? <ul className="divide-y border-y">{history.map((t) => <Row key={t.id} t={t} />)}</ul>
          : <p className="border-y py-8 text-sm text-muted-foreground">{transfers.length ? "Nothing here." : "No transactions yet. Add funds to start."}</p>}
      </section>

      {/* Rarely needed things, kept out of the way. */}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <button type="button" aria-expanded={showPayout} onClick={() => setShowPayout(!showPayout)} className="hover:text-foreground">Payout address: {payoutAddress ? <><span className="font-mono">{short(payoutAddress.address)}</span>{payoutAddress.verified ? "" : " (not verified)"}</> : "not set"}</button>
        {wallet && <span>{wallet.provider} connected <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={disconnectWallet}>Disconnect</button></span>}
        <Link to="/settings?tab=limits" className="hover:text-foreground">Limits</Link>
        <button type="button" className="hover:text-foreground" onClick={() => toast("Export started", { description: "We’ll email you a CSV." })}>Export CSV</button>
      </div>
      {showPayout && <div className="mt-3"><PayoutAddressCard /></div>}
    </div>
  );
}
