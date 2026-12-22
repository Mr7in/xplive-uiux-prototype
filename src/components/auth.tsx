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
  return React.useCallback((fn: () => void) => (user ? fn() : auth.open("signin")), [user, auth]);
}

/**
 * Log in, or sign up in three short steps:
 *   1. email + password (no name field: asking for a "name" here read as "real name" in testing)
 *   2. "Almost there": we sent a link, the account is not active until it is clicked
 *   3. how people see you: display name + username, each explained
 * PLACEHOLDER: auth API (sign-up, verification email sent from "xp.live <noreply@xp.live>", profile).
 * The mock finishes sign-up by logging in as the test viewer.
 */
export function AuthForm({ initial = "signin", onDone }: { initial?: Mode; onDone?: () => void }) {
  const { signIn } = useStore();
  const nav = useNavigate();
  const [mode, setMode] = React.useState<Mode>(initial);
  const [step, setStep] = React.useState<"form" | "sent" | "profile">("form");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [adult, setAdult] = React.useState(false);
  const [display, setDisplay] = React.useState("");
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
      if (!adult) return setError("Confirm you are 18 or older and accept the terms to continue.");
      return setStep("sent");
    }
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      const acc = signIn(email);
      if (!acc) return setError("That email and password don’t match an account. Check for typos, or reset your password.");
      onDone?.();
      if (acc.role === "admin") nav("/admin");
    }, 350);
  };

  if (mode === "signup" && step === "sent") {
    return (
      <div className="grid gap-4">
        <div>
          <p className="font-display text-xl font-bold">Almost there. Check your email.</p>
          <p className="mt-1.5 text-sm text-label">We sent a link to <b className="text-foreground">{email}</b>. Click it to finish creating your account. The link works for one hour.</p>
        </div>
        <p className="text-sm text-muted-foreground">Nothing in your inbox? Look in spam, or <button type="button" className="text-label underline underline-offset-2 hover:text-foreground" onClick={() => setError("We sent the link again.")}>send it again</button>.</p>
        {error && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-sm">{error}</p>}
        <Button variant="outline" onClick={() => { setError(""); setStep("profile"); }}>Preview: I clicked the link</Button>
      </div>
    );
  }
  if (mode === "signup" && step === "profile") {
    const okHandle = /^[a-zA-Z0-9_-]{3,25}$/.test(handle);
    return (
      <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!okHandle) return setError("A username is 3 to 25 letters, numbers, underscores or hyphens."); signIn("test.viewer@xplive.com"); onDone?.(); }}>
        <div>
          <p className="font-display text-xl font-bold">How should people see you?</p>
          <p className="mt-1 text-sm text-label">Your email is confirmed. You can change both of these later.</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="auth-display">Display name</Label>
          <Input id="auth-display" value={display} onChange={(e) => setDisplay(e.target.value.slice(0, 30))} autoFocus />
          <p className="text-xs text-muted-foreground">Shown next to your chat messages. It doesn’t have to be your real name.</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="auth-handle">Username</Label>
          <div className="flex items-center gap-2"><span className="text-muted-foreground">@</span><Input id="auth-handle" autoComplete="username" value={handle} onChange={(e) => setHandle(e.target.value.trim().slice(0, 25))} /></div>
          <p className="text-xs text-muted-foreground">Your public address, xp.live/@{handle || "username"}. 3 to 25 letters, numbers, underscores or hyphens.</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral-soft">{error}</p>}
        <Button type="submit" size="lg">Finish</Button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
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
          <Checkbox className="mt-0.5" checked={adult} onCheckedChange={(v) => setAdult(v === true)} /> I’m 18 or older and I accept the Terms and Privacy Policy.
        </label>
      )}
      {error && <p role="alert" className="rounded-lg bg-coral/10 px-3 py-2 text-sm text-coral-soft">{error}</p>}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Checking…" : mode === "signin" ? "Log in" : "Create account"}</Button>
      {mode === "signup" && <p className="text-center text-xs text-muted-foreground">Next: confirm your email, then pick a username.</p>}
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
          <DialogTitle>{mode === "signup" ? "Join xp.live" : "Welcome back"}</DialogTitle>
          <DialogDescription>{mode === "signup" ? "Watch live, chat and call what happens next." : "Log in to chat, follow creators and predict."}</DialogDescription>
        </DialogHeader>
        <AuthForm initial={mode ?? "signin"} onDone={close} />
      </DialogContent>
    </Dialog>
  );
}
