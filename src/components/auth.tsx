import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { LogoMark } from "@/components/brand/Logo";
import { useStore } from "@/lib/store";
import { useWalletUI } from "@/components/WalletDialogs";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";
interface Ctx { mode: Mode | null; open: (m: Mode) => void; close: () => void }
const AuthCtx = React.createContext<Ctx | null>(null);

export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = React.useState<Mode | null>(null);
  const value = React.useMemo(() => ({ mode, open: (m: Mode) => setMode(m), close: () => setMode(null) }), [mode]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuthDialog() {
  const c = React.useContext(AuthCtx);
  if (!c) throw new Error("useAuthDialog outside provider");
  return c;
}

/** Returns a guard: run the action when signed in, otherwise open the sign-in dialog. */
export function useRequireAuth() {
  const { user } = useStore();
  const auth = useAuthDialog();
  // A visitor who taps Yes, Follow or the chat box is most likely new, so this opens sign-up; logging in is one link away.
  return React.useCallback((fn: () => void) => (user ? fn() : auth.open("signup")), [user, auth]);
}

/**
 * Log in, or sign up (iteration 11). Sign-up is one thing per screen:
 *   1. email + password
 *   2. check your email
 *   3. pick a username (the only setup there is; a display name can be changed later in Settings)
 *   4. add funds, which can be skipped (opens the add-funds dialog)
 * PLACEHOLDER: auth API (sign-up, verification email sent from "xp.live <noreply@xp.live>", profile).
 */
function Steps({ at }: { at: number }) {
  return (
    <p className="flex items-center gap-1.5" aria-label={`Step ${at} of 4`}>
      {[1, 2, 3, 4].map((n) => <span key={n} className={cn("h-1 w-7 rounded-full", n <= at ? "bg-foreground" : "bg-border")} />)}
    </p>
  );
}

export function AuthForm({ initial = "signin", onDone }: { initial?: Mode; onDone?: () => void }) {
  const { signIn, signUp } = useStore();
  const ui = useWalletUI();
  const nav = useNavigate();
  const [mode, setMode] = React.useState<Mode>(initial);
  const [step, setStep] = React.useState<"form" | "sent" | "profile">("form");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [adult, setAdult] = React.useState(false);
  const [handle, setHandle] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { setMode(initial); setStep("form"); }, [initial]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) return setError(mode === "signup" ? "Enter your email address." : "Enter the email address you signed up with.");
    if (password.length < 6) return setError("Passwords are at least 6 characters.");
    if (mode === "signup") {
      if (!adult) return setError("Confirm you are 18 or older to continue.");
      return setStep("sent");
    }
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      const acc = signIn(email);
      if (!acc) return setError("That email and password don’t match an account.");
      onDone?.();
      if (acc.role === "admin") nav("/admin");
    }, 350);
  };

  if (mode === "signup" && step === "sent") {
    return (
      <div className="grid gap-5">
        <Steps at={2} />
        <div>
          <p className="font-display text-xl font-bold">Check your email</p>
          <p className="mt-1.5 text-sm text-label">Click the link we sent to <b className="text-foreground">{email}</b>.</p>
        </div>
        {error && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-sm">{error}</p>}
        <Button variant="outline" onClick={() => { setError(""); setStep("profile"); }}>Preview: I clicked the link</Button>
        <button type="button" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setError("Sent again. Check spam too.")}>Send it again</button>
      </div>
    );
  }
  if (mode === "signup" && step === "profile") {
    const okHandle = /^[a-zA-Z0-9_-]{3,25}$/.test(handle);
    return (
      <form className="grid gap-5" noValidate onSubmit={(e) => {
        e.preventDefault();
        if (!okHandle) return setError("3 to 25 letters, numbers, _ or -.");
        signUp(email, handle);
        onDone?.();
        ui.open("welcome");
      }}>
        <Steps at={3} />
        <div className="grid gap-2">
          <Label htmlFor="auth-handle" className="font-display text-xl font-bold">Pick a username</Label>
          <Input id="auth-handle" autoComplete="username" autoFocus value={handle} onChange={(e) => { setHandle(e.target.value.trim().slice(0, 25)); setError(""); }} className="h-12 text-base" />
          <p className="text-xs text-muted-foreground">Shown next to your chat messages.</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral-soft">{error}</p>}
        <Button type="submit" size="lg">Continue</Button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      {mode === "signup" && <Steps at={1} />}
      <div className="grid gap-2">
        <Label htmlFor="auth-email">Email</Label>
        <Input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="auth-password">Password</Label>
          {mode === "signin" && <button type="button" className="text-xs text-label hover:text-foreground">Forgot password?</button>}
        </div>
        <div className="relative">
          <Input id="auth-password" type={show ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {mode === "signup" && (
        <label className="flex items-start gap-3 text-sm text-label">
          <Checkbox className="mt-0.5" checked={adult} onCheckedChange={(v) => setAdult(v === true)} /> I’m 18 or older and accept the Terms.
        </label>
      )}
      {error && <p role="alert" className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral-soft">{error}</p>}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Checking…" : mode === "signin" ? "Log in" : "Create account"}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "signin" ? "New to xp.live? " : "Already have an account? "}
        <button type="button" className="font-semibold text-foreground underline underline-offset-2" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>
          {mode === "signin" ? "Create an account" : "Log in"}
        </button>
      </p>
    </form>
  );
}

export function SignInDialog() {
  const { mode, close } = useAuthDialog();
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="items-start">
          <LogoMark size={40} className="mb-2" />
          <DialogTitle>{mode === "signup" ? "Create your account" : "Log in"}</DialogTitle>
          <DialogDescription className="sr-only">{mode === "signup" ? "Sign up to chat and predict." : "Log in to chat and predict."}</DialogDescription>
        </DialogHeader>
        <AuthForm initial={mode ?? "signin"} onDone={close} />
      </DialogContent>
    </Dialog>
  );
}
