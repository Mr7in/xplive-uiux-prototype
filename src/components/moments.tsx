/**
 * Five small interactions, each used only where the motion tells the user something:
 *   RollingNumber   a figure that rolls to its new value (balance, what you win)
 *   CopyButton      "Copy" rolls to "Copied" with a drawn check
 *   SwipeConfirm    drag to the end to confirm; phones only, for moving money out
 *   CodeInput       six digit code that shakes when it is wrong
 *   BellToggle      go-live alerts on or off; the bell rings when switched on, a slash is drawn when off
 *
 * Adapted from UI Moments by Guanmo, https://github.com/guanmo-ai/ui-moments
 * Copyright (c) 2026 guanmo-ai, MIT. Full notice: public/licenses/ui-moments.txt (keep that file).
 */
import * as React from "react";
import { ArrowRight, Check, ChevronRight, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** `value` is the formatted figure, for example "1,204.50". Digits roll, the rest stays put. */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  const chars = value.split("");
  return (
    <span className={cn("whitespace-nowrap font-mono tabular", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="select-none">
        {chars.map((c, i) => {
          const place = chars.length - i; // counted from the right, so cents stay cents when the figure grows
          if (!/\d/.test(c)) return <span key={`s${place}`}>{c}</span>;
          return (
            <span key={place} className="relative inline-block [clip-path:inset(0)]">
              <span className="invisible">0</span>
              <span className="absolute inset-x-0 top-0 transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `translateY(-${Number(c) * 10}%)`, transitionDelay: `${Math.min(place, 6) * 20}ms` }}>
                {"0123456789".split("").map((d) => <span key={d} className="block">{d}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

/** `onFail` runs when the browser blocks the clipboard, so the caller can select the text instead. */
export function CopyButton({ value, onFail, className }: { value: string; onFail?: () => void; className?: string }) {
  const [done, setDone] = React.useState(false);
  const timer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch { onFail?.(); return; }
    setDone(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 1600);
  };
  const roll = "col-start-1 row-start-1 transition-[transform,opacity] duration-300 motion-reduce:transition-none";
  return (
    <Button type="button" variant="secondary" onClick={copy} aria-label={done ? "Copied" : "Copy"} className={cn("transition-colors", done && "text-neon", className)}>
      <span className="grid" aria-hidden>
        <Copy className={cn(roll, done && "scale-50 opacity-0")} />
        <Check className={cn("col-start-1 row-start-1 transition-[stroke-dashoffset] duration-300 [stroke-dasharray:24] motion-reduce:transition-none", done ? "delay-100 [stroke-dashoffset:0]" : "[stroke-dashoffset:24]")} />
      </span>
      <span className="grid overflow-hidden text-left" aria-hidden>
        <span className={cn(roll, done && "-translate-y-full opacity-0")}>Copy</span>
        <span className={cn(roll, !done && "translate-y-full opacity-0")}>Copied</span>
      </span>
      <span className="sr-only" role="status">{done ? "Copied" : ""}</span>
    </Button>
  );
}

const KNOB = 48, PAD = 4;
/** Drag the knob to the end to confirm. Keyboard and screen readers just press it. */
export function SwipeConfirm({ label, onConfirm, disabled }: { label: React.ReactNode; onConfirm: () => void; disabled?: boolean }) {
  const track = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ from: number; max: number } | null>(null);
  const [x, setX] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const [max, setMax] = React.useState(1);
  const labelId = React.useId();
  const finish = (ok: boolean) => {
    if (!drag.current) return;
    const end = drag.current.max;
    drag.current = null;
    setHeld(false);
    if (!ok) return setX(0);
    setX(end);
    navigator.vibrate?.(10);
    onConfirm();
  };
  const p = Math.min(1, x / max);
  return (
    <div ref={track} className={cn("relative h-14 w-full touch-pan-y select-none overflow-hidden rounded-lg bg-secondary", disabled && "opacity-50")}>
      <span aria-hidden className={cn("absolute inset-0 origin-left bg-lime/20", !held && "transition-transform duration-300 motion-reduce:transition-none")} style={{ transform: `scaleX(${p === 0 ? 0 : 0.15 + 0.85 * p})` }} />
      <span id={labelId} className="absolute inset-y-0 left-14 right-3 flex items-center justify-center gap-1 text-base font-semibold" style={{ opacity: 1 - p }}>
        {label}<ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </span>
      <button type="button" disabled={disabled} aria-labelledby={labelId}
        onClick={(e) => { if (e.detail === 0) onConfirm(); }}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0 || !track.current) return;
          const m = track.current.clientWidth - KNOB - PAD * 2;
          drag.current = { from: e.clientX, max: m };
          setMax(m); setHeld(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => { if (drag.current) setX(Math.max(0, Math.min(drag.current.max, e.clientX - drag.current.from))); }}
        onPointerUp={(e) => { if (drag.current) finish(e.clientX - drag.current.from >= drag.current.max * 0.9); }}
        onPointerCancel={() => finish(false)}
        className={cn("absolute left-1 top-1 grid h-12 w-12 touch-none place-items-center rounded-md bg-lime text-lime-ink", !held && "transition-transform duration-300 motion-reduce:transition-none")}
        style={{ transform: `translateX(${x}px)` }}>
        <ArrowRight className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
}

/** Calls `check` when all digits are in. A wrong code shakes, says so and clears. */
export function CodeInput({ length = 6, check, onDone }: { length?: number; check: (code: string) => boolean; onDone: () => void }) {
  const [digits, setDigits] = React.useState<string[]>(() => Array(length).fill(""));
  const [state, setState] = React.useState<"idle" | "error" | "ok">("idle");
  const row = React.useRef<HTMLDivElement>(null);
  const boxes = React.useRef<(HTMLInputElement | null)[]>([]);
  const timer = React.useRef<number>();
  React.useEffect(() => { boxes.current[0]?.focus(); return () => window.clearTimeout(timer.current); }, []);
  const fill = (at: number, text: string) => {
    const add = text.replace(/\D/g, "").slice(0, length - at).split("");
    if (!add.length || state === "ok") return;
    window.clearTimeout(timer.current);
    const next = state === "error" ? Array<string>(length).fill("") : [...digits];
    add.forEach((d, k) => { next[at + k] = d; });
    setDigits(next);
    setState("idle");
    boxes.current[Math.min(length - 1, at + add.length)]?.focus();
    if (next.some((d) => !d)) return;
    if (check(next.join(""))) {
      setState("ok");
      timer.current = window.setTimeout(onDone, 700);
      return;
    }
    setState("error");
    if (!calm()) row.current?.animate([0, -9, 8, -6, 4, 0].map((v) => ({ transform: `translateX(${v}px)` })), { duration: 420, easing: "ease-out" });
    timer.current = window.setTimeout(() => { setDigits(Array(length).fill("")); boxes.current[0]?.focus(); }, 650);
  };
  return (
    <div className="grid gap-2">
      <div ref={row} role="group" aria-label={`${length} digit code`} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} aria-label={`Digit ${i + 1}`} aria-invalid={state === "error"}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => fill(i, e.target.value.length > 1 && d ? e.target.value.replace(d, "") : e.target.value)}
            onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData("text")); }}
            onKeyDown={(e) => {
              if (e.key === "Backspace") { e.preventDefault(); const at = d ? i : Math.max(0, i - 1); setDigits((v) => v.map((x, k) => (k === at ? "" : x))); boxes.current[at]?.focus(); }
              if (e.key === "ArrowLeft") boxes.current[i - 1]?.focus();
              if (e.key === "ArrowRight") boxes.current[i + 1]?.focus();
            }}
            className={cn("h-14 w-full rounded-lg border border-input bg-secondary text-center font-mono text-xl transition-colors",
              state === "error" && "border-coral-soft text-coral-soft", state === "ok" && "border-neon text-neon")} />
        ))}
      </div>
      <p role="status" className={cn("min-h-5 text-sm leading-5", state === "error" ? "text-coral-soft" : "text-neon")}>{state === "error" ? "Wrong code, try again" : state === "ok" ? "Email confirmed" : ""}</p>
    </div>
  );
}

export function BellToggle({ on, onChange, label, className }: { on: boolean; onChange: (on: boolean) => void; label: string; className?: string }) {
  const body = React.useRef<SVGGElement>(null);
  const clapper = React.useRef<SVGPathElement>(null);
  const click = () => {
    onChange(!on);
    if (on || calm()) return;
    const swing = [0, 18, -15, 11, -7, 3, 0];
    body.current?.animate(swing.map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 760, easing: "ease-out" });
    clapper.current?.animate(swing.map((d) => ({ transform: `rotate(${-d * 1.4}deg)` })), { duration: 760, delay: 40, easing: "ease-out" });
  };
  const pivot: React.CSSProperties = { transformBox: "view-box", transformOrigin: "12px 3px" };
  return (
    <Button type="button" variant="outline" size="icon" aria-pressed={on} aria-label={label} title={label} onClick={click} className={cn(!on && "text-muted-foreground", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="overflow-visible" aria-hidden>
        <g ref={body} style={pivot}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z" /><path d="M12 3v2" /></g>
        <path ref={clapper} style={pivot} d="M10 20.5a2 2 0 0 0 4 0" />
        <path d="M4 4l16 16" className="transition-[stroke-dashoffset] duration-300 [stroke-dasharray:26] motion-reduce:transition-none" style={{ strokeDashoffset: on ? 26 : 0, opacity: on ? 0 : 1 }} />
      </svg>
    </Button>
  );
}
