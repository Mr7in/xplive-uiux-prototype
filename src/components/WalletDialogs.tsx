import * as React from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, CreditCard, Droplets, Loader2, Lock, LogOut, Smartphone, Wallet as WalletIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useStore, type FiatMethod, type WalletProvider } from "@/lib/store";
import { NETWORK, short } from "@/lib/chain";
import { CodeInput, CopyButton, SwipeConfirm } from "@/components/moments";
import { useMedia } from "@/lib/useMedia";
import { cn, fmtUSD2, fmtUSDC } from "@/lib/utils";

type Panel = "add" | "welcome" | "withdraw" | null;
const Ctx = React.createContext<{ open: (p: Exclude<Panel, null>) => void } | null>(null);

export function WalletUIProvider({ children }: { children: React.ReactNode }) {
  const [panel, setPanel] = React.useState<Panel>(null);
  const value = React.useMemo(() => ({ open: (p: Exclude<Panel, null>) => setPanel(p) }), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      <AddFundsDialog open={panel === "add" || panel === "welcome"} welcome={panel === "welcome"} onOpenChange={(o) => setPanel(o ? "add" : null)} />
      <WithdrawDialog open={panel === "withdraw"} onOpenChange={(o) => setPanel(o ? "withdraw" : null)} />
    </Ctx.Provider>
  );
}

export function useWalletUI() {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("useWalletUI outside provider");
  return c;
}

/** Testnet / mainnet chip. */
export function NetworkChip({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-polygon/40 bg-polygon/10 px-2 py-0.5 text-[11px] font-semibold text-violet", className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-polygon" />
      {NETWORK.name}{NETWORK.testnet && " · testnet"}
    </span>
  );
}

/**
 * Transaction reference. In the mock it opens a preview of the explorer record inside the prototype
 * (/tx/:hash), so it never lands on a "not found" page. A hash that is not confirmed yet shows
 * "On-chain record pending" with no link.
 * PLACEHOLDER: in the build, link only confirmed hashes to `${NETWORK.explorer}/tx/<hash>` (amoy.polygonscan.com in dev).
 */
export function TxLink({ hash, className, pending, label }: { hash: string; className?: string; pending?: boolean; label?: string }) {
  if (pending) return <span className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground", className)}><Loader2 className="h-3 w-3 animate-spin" /> On-chain record pending</span>;
  return (
    <Link to={`/tx/${hash}`} className={cn("inline-flex items-center gap-1 font-mono text-xs text-label underline-offset-2 hover:text-foreground hover:underline", className)} title={`View on Polygonscan (${NETWORK.testnet ? "testnet" : NETWORK.name})`}>
      {label ?? short(hash, 8, 6)} <span aria-hidden>↗</span><span className="sr-only">(opens the explorer record)</span>
    </Link>
  );
}

function CopyField({ value, label }: { value: string; label: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <div className="flex gap-2">
      <Input ref={ref} readOnly value={value} aria-label={label} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
      <CopyButton value={value} onFail={() => { ref.current?.select(); toast("Press Ctrl+C or ⌘C to copy"); }} />
    </div>
  );
}

function Qr({ value }: { value: string }) {
  const [svg, setSvg] = React.useState("");
  React.useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: "svg", margin: 1, color: { dark: "#0e1019", light: "#ffffff" } }).then((s) => { if (alive) setSvg(s); });
    return () => { alive = false; };
  }, [value]);
  return <div className="h-40 w-40 shrink-0 overflow-hidden rounded-xl bg-white p-2 [&_svg]:h-full [&_svg]:w-full" role="img" aria-label="QR code of your deposit address" dangerouslySetInnerHTML={{ __html: svg }} />;
}

const WALLETS: { name: WalletProvider; hint: string }[] = [
  { name: "MetaMask", hint: "Browser extension" },
  { name: "Coinbase Wallet", hint: "Extension or app" },
  { name: "Rabby", hint: "Browser extension" },
  { name: "WalletConnect", hint: "Scan with a mobile wallet" },
];

function ConnectTab() {
  const { wallet, connectWallet, disconnectWallet, depositFromWallet, transfers } = useStore();
  const [connecting, setConnecting] = React.useState<WalletProvider | null>(null);
  const [amount, setAmount] = React.useState("25");
  const [step, setStep] = React.useState<"idle" | "approve" | "sent">("idle");
  const [hash, setHash] = React.useState("");
  const amt = Number(amount) || 0;
  const tx = transfers.find((t) => t.txHash === hash);

  if (!wallet)
    return (
      <div className="grid gap-2">
        {WALLETS.map((w) => (
          <button
            key={w.name}
            disabled={!!connecting}
            onClick={async () => { setConnecting(w.name); await connectWallet(w.name); setConnecting(null); toast.success(`${w.name} connected`); }}
            className="flex h-14 items-center gap-3 rounded-xl border px-4 text-left transition hover:border-input hover:bg-secondary disabled:opacity-60"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-secondary"><WalletIcon className="h-4 w-4" /></span>
            <span className="flex-1"><span className="block font-semibold">{w.name}</span><span className="text-xs text-muted-foreground">{w.hint}</span></span>
            {connecting === w.name && <Loader2 className="h-4 w-4 animate-spin" />}
          </button>
        ))}
        <p className="pt-1 text-xs text-muted-foreground">Your wallet will ask to switch to {NETWORK.name} (chain {NETWORK.chainId}) if it’s on another network.</p>
      </div>
    );

  if (step === "sent" && tx)
    return (
      <div className="grid gap-4 py-2 text-center">
        {tx.state === "confirmed" ? <CheckCircle2 className="mx-auto h-10 w-10 text-yes" /> : <Loader2 className="mx-auto h-10 w-10 animate-spin text-neon" />}
        <div>
          <p className="font-display text-xl font-bold">{tx.state === "confirmed" ? `${fmtUSDC(tx.amount)} added` : "Waiting for the block to finalise"}</p>
          <p className="text-sm text-muted-foreground">{tx.state === "confirmed" ? "It’s in your balance and ready to use." : `${tx.confirmations ?? 0} of ${NETWORK.confirmations} confirmations`}</p>
        </div>
        <Progress value={((tx.confirmations ?? 0) / NETWORK.confirmations) * 100} />
        <TxLink hash={hash} className="mx-auto" />
        <Button variant="secondary" onClick={() => { setStep("idle"); setHash(""); }}>{tx.state === "confirmed" ? "Add more" : "Deposit again"}</Button>
      </div>
    );

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-secondary"><WalletIcon className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{wallet.provider} · <span className="font-mono">{short(wallet.address)}</span></p>
          <p className="text-xs text-muted-foreground">Wallet balance {fmtUSDC(wallet.balance)} on {NETWORK.name}</p>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="Disconnect wallet" onClick={disconnectWallet}><LogOut /></Button>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="dep-amt">Amount</Label>
        <div className="relative"><Input id="dep-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))} className="h-12 pr-16 font-mono text-lg" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">USDC</span></div>
        <div className="flex gap-1.5">{[10, 25, 50].map((v) => <Button key={v} type="button" size="sm" variant="outline" onClick={() => setAmount(String(v))}>{v}</Button>)}<Button type="button" size="sm" variant="outline" onClick={() => setAmount(fmtUSD2(wallet.balance).replace(/,/g, ""))}>Max</Button></div>
        {amt > wallet.balance && <p className="text-sm text-coral-soft">Your wallet only has {fmtUSDC(wallet.balance)}.</p>}
        {amt > 0 && amt < 1 && <p className="text-sm text-coral-soft">The minimum deposit is 1.00 USDC.</p>}
      </div>
      <Button
        size="lg"
        disabled={amt < 1 || amt > wallet.balance || step === "approve"}
        onClick={() => {
          setStep("approve");
          window.setTimeout(() => { setHash(depositFromWallet(amt)); setStep("sent"); }, 1400);
        }}
      >
        {step === "approve" ? <><Loader2 className="animate-spin" /> Confirm in {wallet.provider}…</> : `Deposit ${fmtUSDC(amt)}`}
      </Button>
      <p className="text-xs text-muted-foreground">You pay a small network fee in POL. Funds are credited after {NETWORK.confirmations} confirmations, usually under a minute.</p>
    </div>
  );
}

function ManualTab() {
  const { depositAddress, reportManualDeposit, transfers } = useStore();
  const pending = transfers.filter((t) => t.kind === "deposit").slice(0, 3);
  return (
    <div className="grid gap-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <Qr value={depositAddress} />
        <div className="grid w-full gap-2">
          <Label>Your xp.live deposit address</Label>
          <CopyField value={depositAddress} label="Deposit address" />
          <div className="flex gap-2 rounded-lg border border-warn/40 bg-warn/10 p-3 text-xs text-warn">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Send only <b>USDC on {NETWORK.name}</b>. Other tokens, or USDC on another network, can’t be recovered.</span>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Network</dt><dd className="text-right">{NETWORK.name} · chain {NETWORK.chainId}</dd>
        <dt className="text-muted-foreground">Token contract</dt><dd className="text-right font-mono">{short(NETWORK.usdc)}</dd>
        <dt className="text-muted-foreground">Minimum</dt><dd className="text-right">1.00 USDC</dd>
        <dt className="text-muted-foreground">Credited after</dt><dd className="text-right">{NETWORK.confirmations} confirmations</dd>
      </dl>
      <Button variant="secondary" onClick={() => { reportManualDeposit(); toast("Watching for your deposit", { description: "We’ll credit it as soon as the block is final." }); }}>I’ve sent it</Button>
      {pending.length > 0 && (
        <div className="grid gap-2 border-t pt-3">
          <p className="text-sm font-semibold">Recent deposits</p>
          {pending.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="font-mono">{fmtUSDC(t.amount)}</span>
              <TxLink hash={t.txHash} />
              <span className={cn("text-xs", t.state === "confirmed" ? "text-yes" : "text-warn")}>{t.state === "confirmed" ? "Credited" : `${t.confirmations ?? 0}/${NETWORK.confirmations}`}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


/* ───────────────────────── Fiat on-ramp (Circle) ───────────────────────── */

/**
 * Card, Apple Pay and Google Pay top-ups through Circle's on-ramp. The viewer pays in their own
 * currency; Circle converts it to USDC and sends it to their xp.live wallet on Polygon.
 * PLACEHOLDER: Circle on-ramp session (quote, hosted payment, ID check, webhook on settlement).
 * Rate, fee and limits below are placeholders, not Circle's pricing.
 */
type Fiat = "EUR" | "USD";
const RATE: Record<Fiat, number> = { EUR: 1.08, USD: 1 }; // PLACEHOLDER: live quote from the on-ramp
const FEE = 0.015; // PLACEHOLDER: on-ramp processing fee
const SYM: Record<Fiat, string> = { EUR: "€", USD: "$" };
const METHODS: { m: FiatMethod; hint: string; icon: React.ElementType }[] = [
  { m: "Apple Pay", hint: "Face ID or Touch ID", icon: Smartphone },
  { m: "Google Pay", hint: "Saved cards on your Google account", icon: Smartphone },
  { m: "Card", hint: "Visa, Mastercard, Maestro", icon: CreditCard },
];
const money = (n: number, c: Fiat) => `${SYM[c]}${n.toFixed(2)}`;

export function fiatQuote(amount: number, cur: Fiat) {
  const fee = Math.round(amount * FEE * 100) / 100;
  const usdc = Math.max(0, Math.round((amount - fee) * RATE[cur] * 100) / 100);
  return { fee, usdc };
}

function PoweredByCircle({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground", className)}>
      <Lock className="h-3 w-3" /> Secure payment · Powered by <span className="font-semibold text-label">Circle</span>
    </p>
  );
}

function FiatTab({ usdc, onDone, onStep }: { usdc: number; onDone: () => void; onStep?: (form: boolean) => void }) {
  const { buyWithFiat, transfers } = useStore();
  const [cur, setCur] = React.useState<Fiat>("EUR");
  const [method, setMethod] = React.useState<FiatMethod>("Apple Pay");
  const [step, setStep] = React.useState<"form" | "pay" | "authorising" | "sent">("form");
  const [hash, setHash] = React.useState("");
  React.useEffect(() => { onStep?.(step === "form"); }, [step, onStep]);
  // What the card is charged so that exactly `usdc` arrives. PLACEHOLDER: the on-ramp's live quote.
  const amt = Math.ceil((usdc / RATE[cur] / (1 - FEE)) * 100) / 100;
  const q = { usdc, fee: Math.round(amt * FEE * 100) / 100 };
  const tx = transfers.find((t) => t.txHash === hash);

  const pay = () => {
    setStep("authorising");
    window.setTimeout(() => { setHash(buyWithFiat(q.usdc, method)); setStep("sent"); }, 1600);
  };

  if (step === "sent" && tx) {
    return (
      <div className="grid gap-4 py-2">
        <div className="text-center">
          {tx.state === "confirmed" ? <CheckCircle2 className="mx-auto h-10 w-10 text-neon" /> : <Loader2 className="mx-auto h-10 w-10 animate-spin text-neon" />}
          <p className="mt-2 font-display text-xl font-bold">{tx.state === "confirmed" ? <><span className="text-neon">+{fmtUSDC(tx.amount)}</span> added</> : "Adding your funds"}</p>
          <p className="text-sm text-muted-foreground">{tx.state === "confirmed" ? "It’s in your balance and ready to use." : `You paid ${money(amt, cur)} with ${method}.`}</p>
        </div>
        {tx.state === "confirmed" ? <Button size="lg" onClick={onDone}>Done</Button> : <Button variant="secondary" onClick={onDone}>Close, it will arrive in a moment</Button>}
      </div>
    );
  }

  if (step === "pay" || step === "authorising") {
    return (
      <div className="grid gap-4">
        <div className="rounded-xl border bg-secondary/40 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm text-label">Pay xp.live</p>
            <p className="font-mono text-2xl font-bold tabular">{money(amt, cur)}</p>
          </div>
          <p className="mt-0.5 text-right text-xs text-muted-foreground">You get <span className="font-mono tabular text-foreground">{fmtUSDC(q.usdc)}</span></p>
          {method === "Card" ? (
            <div className="mt-4 grid gap-2">
              <Label htmlFor="cc-num">Card number</Label>
              <Input id="cc-num" inputMode="numeric" defaultValue="4242 4242 4242 4242" className="font-mono" autoComplete="cc-number" />
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1.5"><Label htmlFor="cc-exp">Expiry</Label><Input id="cc-exp" defaultValue="12 / 28" className="font-mono" autoComplete="cc-exp" /></div>
                <div className="grid gap-1.5"><Label htmlFor="cc-cvc">CVC</Label><Input id="cc-cvc" defaultValue="123" className="font-mono" autoComplete="cc-csc" /></div>
              </div>
              <p className="text-xs text-muted-foreground">Preview: a test card is filled in and nothing is charged. 3-D Secure may ask your bank app to approve.</p>
            </div>
          ) : (
            <div className="mt-4 grid place-items-center gap-2 rounded-lg border bg-background py-6 text-center">
              <Smartphone className="h-7 w-7" />
              <p className="text-sm font-semibold">{method === "Apple Pay" ? "Confirm with Face ID or double-click the side button" : "Choose a card in Google Pay and confirm"}</p>
              <p className="text-xs text-muted-foreground">Preview: nothing is charged.</p>
            </div>
          )}
        </div>
        <Button size="lg" disabled={step === "authorising"} onClick={pay}>
          {step === "authorising" ? <><Loader2 className="animate-spin" /> Approving payment…</> : `Pay ${money(amt, cur)}`}
        </Button>
        <button type="button" disabled={step === "authorising"} onClick={() => setStep("form")} className="text-sm text-label underline underline-offset-2 hover:text-foreground disabled:opacity-50">Back</button>
        <PoweredByCircle />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label="Pay with" className="grid grid-cols-3 gap-2">
        {METHODS.map(({ m, icon: Icon }) => (
          <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
            className={cn("flex h-14 items-center justify-center gap-2 rounded-xl text-sm transition-colors", method === m ? "bg-foreground font-semibold text-background" : "bg-secondary hover:bg-surface")}>
            <Icon className="h-4 w-4" />{m}
          </button>
        ))}
      </div>
      <Button size="lg" onClick={() => setStep("pay")}>Pay {money(amt, cur)}</Button>
      <p className="-mt-1 text-center text-xs text-muted-foreground">
        You get <span className="font-mono tabular text-foreground">{fmtUSDC(q.usdc)}</span> · includes a {money(q.fee, cur)} card fee ·{" "}
        <button type="button" onClick={() => setCur(cur === "EUR" ? "USD" : "EUR")} className="underline underline-offset-2 hover:text-foreground">pay in {cur === "EUR" ? "USD" : "EUR"}</button>
      </p>
    </div>
  );
}

/**
 * Add funds (iteration 13, "Stream first" cashier).
 *   1. How much, in USDC (10 / 25 / 50 / 100 / other), with one line saying what USDC is.
 *   2. Two equal choices: "Card or Apple Pay" (shows what the card is charged) or "Deposit in crypto".
 * `welcome` is the same dialog opened straight after sign-up, with a way to skip.
 */
export function AddFundsDialog({ open, onOpenChange, welcome }: { open: boolean; onOpenChange: (o: boolean) => void; welcome?: boolean }) {
  const { claimFaucet, faucetClaimedToday } = useStore();
  const [way, setWay] = React.useState<null | "card" | "crypto">(null);
  const [amount, setAmount] = React.useState("25");
  const [other, setOther] = React.useState(false);
  const [onForm, setOnForm] = React.useState(true);
  React.useEffect(() => { if (open) { setWay(null); setOnForm(true); setOther(false); setAmount("25"); } }, [open]);
  const amt = Number(amount) || 0;
  const bad = amt < 5 || amt > 1000;
  const eur = Math.ceil((amt / RATE.EUR / (1 - FEE)) * 100) / 100;
  const link = "text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground";
  const option = "flex min-h-[92px] flex-col items-start justify-center gap-1 rounded-2xl bg-secondary px-5 py-4 text-left transition-colors hover:bg-surface disabled:opacity-50";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{way === "crypto" ? "Deposit in crypto" : way === "card" ? <>Add <span className="tabular">{amt.toFixed(2)}</span> USDC by card</> : welcome ? "Add funds to make your first prediction" : "Add funds"}</DialogTitle>
          <DialogDescription className={cn(way && "sr-only")}>Predictions are made in USDC, a digital dollar. 1 USDC is always 1 US dollar.</DialogDescription>
        </DialogHeader>
        {way === null && (
          <>
            <div className="grid grid-cols-5 gap-2" role="group" aria-label="Amount in USDC">
              {[10, 25, 50, 100].map((v) => (
                <button key={v} type="button" aria-pressed={amt === v && !other} onClick={() => { setAmount(String(v)); setOther(false); }}
                  className={cn("h-14 rounded-xl text-lg font-semibold tabular transition-colors", amt === v && !other ? "bg-foreground text-background" : "bg-secondary hover:bg-surface")}>{v}</button>
              ))}
              <button type="button" aria-pressed={other} onClick={() => setOther(true)} className={cn("h-14 rounded-xl text-sm transition-colors", other ? "bg-foreground font-semibold text-background" : "bg-secondary text-label hover:bg-surface")}>Other</button>
            </div>
            {other && (
              <div className="relative">
                <Input id="add-amt" autoFocus inputMode="decimal" aria-label="Amount in USDC" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 7))} className="h-12 pr-16 font-mono text-lg" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">USDC</span>
              </div>
            )}
            {amt > 0 && bad && <p className="text-sm text-coral-soft">Choose between 5 and 1,000 USDC.</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" disabled={bad} onClick={() => setWay("card")} className={option}>
                <span className="flex items-center gap-2 font-display text-lg font-bold"><CreditCard className="h-5 w-5" /> Card or Apple Pay</span>
                <span className="text-sm text-label">You pay about <span className="tabular text-foreground">€{eur.toFixed(2)}</span></span>
              </button>
              <button type="button" disabled={bad} onClick={() => setWay("crypto")} className={option}>
                <span className="flex items-center gap-2 font-display text-lg font-bold"><WalletIcon className="h-5 w-5" /> Deposit in crypto</span>
                <span className="text-sm text-label">Send USDC from your own wallet</span>
              </button>
            </div>
            {welcome && <button type="button" className={cn(link, "justify-self-center")} onClick={() => onOpenChange(false)}>Skip for now</button>}
          </>
        )}
        {way === "card" && (
          <>
            <FiatTab usdc={amt} onDone={() => onOpenChange(false)} onStep={setOnForm} />
            {onForm && <button type="button" className={cn(link, "justify-self-start")} onClick={() => setWay(null)}>Back</button>}
          </>
        )}
        {way === "crypto" && (
          <>
            <Tabs defaultValue="connect">
              <TabsList className="grid grid-cols-2 rounded-lg border-0 bg-secondary p-1">
                <TabsTrigger value="connect" className="h-9 justify-center rounded-md border-0 px-1 text-sm data-[state=active]:bg-background">Connect wallet</TabsTrigger>
                <TabsTrigger value="manual" className="h-9 justify-center rounded-md border-0 px-1 text-sm data-[state=active]:bg-background">Send to address</TabsTrigger>
              </TabsList>
              <TabsContent value="connect"><ConnectTab /></TabsContent>
              <TabsContent value="manual"><ManualTab /></TabsContent>
            </Tabs>
            {NETWORK.testnet && <Button variant="secondary" disabled={faucetClaimedToday} onClick={() => { claimFaucet(); toast.success("10.00 test USDC on its way"); }}>{faucetClaimedToday ? "Test USDC claimed today" : "Get 10.00 test USDC"}</Button>}
            <button type="button" className={cn(link, "justify-self-start")} onClick={() => setWay(null)}>Back</button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sign-up skips the email check, so the first withdrawal asks for it once.
 * PLACEHOLDER: POST /email/code sends it, POST /email/confirm checks it. Here the code is always 246810.
 */
const DEMO_CODE = "246810";
function useEmailConfirmed(userId?: string) {
  const key = `xplive.emailConfirmed.${userId ?? ""}`;
  const read = () => { try { return localStorage.getItem(key) === "1"; } catch { return false; } };
  const [ok, setOk] = React.useState(read);
  React.useEffect(() => { setOk(read()); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [ok, () => { try { localStorage.setItem(key, "1"); } catch { /* storage blocked */ } setOk(true); }] as const;
}

export function WithdrawDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user, balance, payoutAddress, withdraw, transfers } = useStore();
  const [emailOk, confirmEmail] = useEmailConfirmed(user?.id);
  const [asking, setAsking] = React.useState(false);
  const phone = useMedia("(max-width: 767px) and (pointer: coarse)");
  const [amount, setAmount] = React.useState("");
  const [hash, setHash] = React.useState("");
  const amt = Number(amount) || 0;
  const tx = transfers.find((t) => t.txHash === hash);
  React.useEffect(() => { if (!open) { setHash(""); setAmount(""); setAsking(false); } }, [open]);
  const ready = payoutAddress?.verified;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1"><NetworkChip /></div>
          <DialogTitle>Withdraw</DialogTitle>
          <DialogDescription>USDC is sent to your verified payout address on {NETWORK.name}. Network fees are covered by xp.live.</DialogDescription>
        </DialogHeader>
        {!ready ? (
          <div className="rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-warn">
            {payoutAddress ? "Verify your payout address first: sign the message in your wallet from the Wallet page." : "Add a payout address on the Wallet page before you withdraw."}
          </div>
        ) : hash && tx ? (
          <div className="grid gap-3 text-center">
            {tx.state === "confirmed" ? <CheckCircle2 className="mx-auto h-10 w-10 text-yes" /> : <Loader2 className="mx-auto h-10 w-10 animate-spin text-neon" />}
            <p className="font-display text-xl font-bold">{tx.state === "confirmed" ? "Sent" : "Sending…"}</p>
            <p className="text-sm text-muted-foreground">{fmtUSDC(Math.abs(tx.amount))} to <span className="font-mono">{short(payoutAddress!.address)}</span></p>
            <TxLink hash={hash} className="mx-auto" />
          </div>
        ) : asking ? (
          <div className="grid gap-4">
            <p className="text-sm text-label">Enter the 6 digit code we sent to <span className="font-medium text-foreground">{user?.email}</span>. You only do this once.</p>
            <CodeInput check={(c) => c === DEMO_CODE} onDone={() => { confirmEmail(); setAsking(false); }} />
            <div className="flex items-center justify-between gap-3 text-sm">
              <button type="button" className="text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => setAsking(false)}>Back</button>
              <button type="button" className="text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => toast("New code sent", { description: "Preview: no email is actually sent." })}>Send a new code</button>
            </div>
            <p className="text-xs text-muted-foreground">Preview code: <span className="font-mono">{DEMO_CODE}</span></p>
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="grid gap-2">
              <div className="flex justify-between text-sm"><Label htmlFor="wd-amt">Amount</Label><span className="text-xs text-muted-foreground">Available {fmtUSDC(balance)}</span></div>
              <div className="relative"><Input id="wd-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 9))} className="h-12 pr-24 font-mono text-lg" placeholder="0.00" /><button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-neon" onClick={() => setAmount(String(balance))}>Max</button></div>
              {amt > balance && <p className="text-sm text-coral-soft">That’s more than your available balance.</p>}
              {amt > 0 && amt < 5 && <p className="text-sm text-coral-soft">The minimum withdrawal is 5.00 USDC.</p>}
            </div>
            <dl className="grid grid-cols-2 gap-y-1 rounded-xl bg-secondary p-3 text-sm">
              <dt className="text-muted-foreground">To</dt><dd className="text-right font-mono">{short(payoutAddress!.address)}</dd>
              <dt className="text-muted-foreground">Network fee</dt><dd className="text-right">Paid by xp.live</dd>
              <dt className="text-muted-foreground">You receive</dt><dd className="text-right font-mono font-bold">{fmtUSDC(amt)}</dd>
            </dl>
            {!emailOk ? <Button size="lg" disabled={amt < 5 || amt > balance} onClick={() => setAsking(true)}>Confirm your email</Button>
              : phone ? <SwipeConfirm disabled={amt < 5 || amt > balance} label="Slide to withdraw" onConfirm={() => setHash(withdraw(amt))} />
              : <Button size="lg" disabled={amt < 5 || amt > balance} onClick={() => setHash(withdraw(amt))}>Withdraw {fmtUSDC(amt)}</Button>}
            <p className="text-xs text-muted-foreground">Withdrawals over 1,000.00 USDC are reviewed by our team before sending.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
