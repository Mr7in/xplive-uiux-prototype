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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useAuthDialog } from "@/components/auth";
import { NETWORK, short } from "@/lib/chain";
import { useMedia } from "@/lib/useMedia";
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
  const [all, setAll] = React.useState(false); // before the early return below: hooks must always run
  const wide = useMedia("(min-width: 1024px)");
  if (!user) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState icon={WalletIcon} title="Log in to see your wallet" action={<Button onClick={() => auth.open("signin")}>Log in</Button>} /></div>;

  // Same grouping as My predictions, so both pages show the same figure for money tied up in predictions.
  const openRows = myRows.filter((r) => groupOf(r) !== "done");
  const atStake = openRows.reduce((a, r) => a + r.p.amount, 0);
  const posIds = new Set(positions.map((p) => p.id));
  const isKind = (t: (typeof transfers)[number]) => kind === "all" || (kind === "predictions" ? ["prediction", "payout", "refund"].includes(t.kind) : ["deposit", "withdrawal", "faucet"].includes(t.kind));
  const pending = transfers.filter((t) => t.state === "pending");
  const history = transfers.filter((t) => t.state !== "pending" && isKind(t));
  // Plain words for what each line is. The question follows after the dot.
  const what = (label: string) => label.replace(/^(Back to you|Prediction|Won) · /, "").replace(/ \(voided\)$/, "").replace(/^Top-up with (.+) via Circle$/, "Added by $1");
  const days: { day: string; items: typeof transfers }[] = [];
  for (const t of all ? history : history.slice(0, wide ? 12 : 8)) {
    const day = when(at(t.minsAgo, t.at)).replace(/,? \d{1,2}:\d{2}$/, "");
    if (days[days.length - 1]?.day !== day) days.push({ day, items: [] });
    days[days.length - 1].items.push(t);
  }

  const Row = ({ t }: { t: (typeof transfers)[number] }) => {
    const posId = t.marketId && posIds.has(t.id.slice(2)) ? t.id.slice(2) : null;
    return (
      <li>
        <Link to={posId ? `/predictions/${posId}` : `/tx/${t.txHash}`} className="flex min-h-12 items-center gap-6 rounded-lg px-2 py-2.5 hover:bg-secondary/60">
          <span className="min-w-0 flex-1 leading-6">{what(t.label)}{t.state === "failed" && <span className="text-coral-soft">, failed</span>}</span>
          {t.state === "pending" && <Loader2 className="h-4 w-4 animate-spin text-warn" aria-label="Pending" />}
          <span className={cn("shrink-0 font-mono tabular", t.state === "failed" ? "text-muted-foreground line-through" : t.amount > 0 && "text-neon")}>{t.amount > 0 ? "+" : "−"}{fmtUSD2(Math.abs(t.amount))}</span>
        </Link>
      </li>
    );
  };

  // Rarely needed things, kept out of the way: under the balance on desktop, at the very end on phones.
  const extras = (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <button type="button" aria-expanded={showPayout} onClick={() => setShowPayout(!showPayout)} className="hover:text-foreground">Payout address: {payoutAddress ? <><span className="font-mono">{short(payoutAddress.address)}</span>{payoutAddress.verified ? "" : " (not verified)"}</> : "not set"}</button>
        {wallet && <span>{wallet.provider} connected <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={disconnectWallet}>Disconnect</button></span>}
        <button type="button" className="hover:text-foreground" onClick={() => toast("Export started", { description: "We’ll email you a CSV." })}>Export CSV</button>
      </div>
      {showPayout && <div className="mt-3"><PayoutAddressCard /></div>}
    </>
  );

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 md:px-6">
      <PageTitle title="Wallet" />
      <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <aside aria-label="Balance" className="lg:order-2 lg:h-fit lg:rounded-xl lg:bg-card lg:p-6">
          <p className="font-mono text-5xl font-normal tracking-tight tabular lg:text-4xl"><RollingNumber value={fmtUSD2(balance)} /> <span className="text-lg text-muted-foreground">USDC</span></p>
          {atStake > 0 && <Link to="/my-predictions" className="mt-2 inline-block text-sm text-label hover:text-foreground"><span className="font-mono tabular">{fmtUSD2(atStake)}</span> more in predictions</Link>}
          <div className="mt-5 flex gap-2 lg:grid lg:grid-cols-2">
            <Button variant="outline" size="lg" onClick={() => ui.open("withdraw")}>Withdraw</Button>
            <Button size="lg" onClick={() => ui.open("add")}>Add funds</Button>
          </div>
          {wide && extras}
        </aside>
        <div className="min-w-0">
      {pending.length > 0 && (
        <section className="mb-10" aria-labelledby="pend-h">
          <h2 id="pend-h" className="mb-3 font-display text-xl font-semibold">Pending</h2>
          <ul className="-mx-2">{pending.map((t) => <Row key={t.id} t={t} />)}</ul>
        </section>
      )}

      <section aria-labelledby="tx-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="tx-h" className="font-display text-xl font-semibold">History</h2>
          <Select value={kind} onValueChange={(v) => { setKind(v); setAll(false); }}>
            <SelectTrigger aria-label="Show" className="w-auto gap-2 border-0 px-2 text-label"><SelectValue /></SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">Everything</SelectItem>
              <SelectItem value="funding">Deposits and withdrawals</SelectItem>
              <SelectItem value="predictions">Predictions</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {history.length
          ? <>
              {days.map((d) => (
                <div key={d.day} className="mb-6">
                  <h3 className="mb-1 font-sans text-sm font-normal tracking-normal text-muted-foreground">{d.day}</h3>
                  <ul className="-mx-2">{d.items.map((t) => <Row key={t.id} t={t} />)}</ul>
                </div>
              ))}
              {!all && history.length > (wide ? 12 : 8) && <Button variant="outline" onClick={() => setAll(true)}>Show all</Button>}
            </>
          : <p className="py-4 text-muted-foreground">{transfers.length ? "Nothing here." : "No transactions yet. Add funds to start."}</p>}
      </section>
        </div>
      </div>
      {!wide && extras}
    </div>
  );
}
