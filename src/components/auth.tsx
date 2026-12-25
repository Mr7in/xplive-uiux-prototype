import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
 * Log in, or sign up (iteration 13). Sign-up is one screen: username, email, password, 18+.
 * There is no email check at sign-up; the email is confirmed before the first withdrawal.
 * Creating the account opens the add-funds dialog ("welcome"), which can be skipped.
 * PLACEHOLDER: auth API (sign-up, profile; verification email sent at first withdrawal).
 */
export function AuthForm({ initial = "signin", onDone }: { initial?: Mode; onDone?: () => void }) {
  const { signIn, signUp } = useStore();
  const ui = useWalletUI();
  const nav = useNavigate();
  const [mode, setMode] = React.useState<Mode>(initial);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [adult, setAdult] = React.useState(false);
  const [handle, setHandle] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { setMode(initial); }, [initial]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (mode === "signup" && !/^[a-zA-Z0-9_-]{3,25}$/.test(handle)) return setError("Username: 3 to 25 letters, numbers, _ or -.");
    if (!email.includes("@")) return setError(mode === "signup" ? "Enter your email address." : "Enter the email address you signed up with.");
    if (password.length < 6) return setError("Passwords are at least 6 characters.");
    if (mode === "signup") {
      if (!adult) return setError("Confirm you are 18 or older to continue.");
      signUp(email, handle);
      onDone?.();
      return ui.open("welcome");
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

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      {mode === "signup" && (
        <div className="grid gap-2">
          <Label htmlFor="auth-handle">Username</Label>
          <Input id="auth-handle" autoComplete="username" autoFocus value={handle} onChange={(e) => { setHandle(e.target.value.trim().slice(0, 25)); setError(""); }} className="h-12 text-base" />
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="auth-email">Email</Label>
        <Input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus={mode === "signin"} className="h-12 text-base" />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="auth-password">Password</Label>
          {mode === "signin" && <button type="button" className="text-xs text-label hover:text-foreground">Forgot password?</button>}
        </div>
        <div className="relative">
          <Input id="auth-password" type={show ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 pr-10 text-base" />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1.5 top-2 grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground" aria-label={show ? "Hide password" : "Show password"}>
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
      {mode === "signup" && <p className="-mt-1 text-center text-xs text-muted-foreground">No email check now. We confirm it before your first withdrawal.</p>}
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
  const up = mode === "signup";
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent className={cn("max-h-[94dvh] gap-0 overflow-y-auto p-0", up ? "max-w-[900px]" : "max-w-md")}>
        <div className={cn(up && "grid md:grid-cols-[1.05fr_1fr]")}>
          {up && (
            // The offer. Lime panel, no logo box. On phones it shrinks to a headline above the form.
            <div className="flex flex-col justify-between gap-6 bg-lime p-6 text-lime-ink md:min-h-[560px] md:rounded-l-[inherit] md:p-10">
              <p className="font-display text-lg font-semibold tracking-tight">xp.live</p>
              <div>
                <p className="font-display text-[2rem] font-semibold leading-[1.02] tracking-tight text-balance md:text-[3.25rem]">Predict what happens in your favourite stream</p>
                <ul className="mt-6 hidden gap-2 text-[15px] font-medium md:grid">
                  <li>A yes or no question, live, while you watch.</li>
                  <li>Pick a side from 1 USDC.</li>
                  <li>Paid out when the streamer posts the result.</li>
                </ul>
              </div>
            </div>
          )}
          <div className="grid content-center gap-5 p-6 md:p-10">
            <DialogHeader className="items-start">
              <DialogTitle className="text-2xl">{up ? "Create your account" : "Log in"}</DialogTitle>
              <DialogDescription className="sr-only">{up ? "Sign up to chat and predict." : "Log in to chat and predict."}</DialogDescription>
            </DialogHeader>
            <AuthForm initial={mode ?? "signin"} onDone={close} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
