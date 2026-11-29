import { useEffect, useRef, useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

type CopyState = "idle" | "copied" | "error";

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Fallback for non-secure contexts
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    const ok = document.execCommand("copy");
    if (!ok) throw new Error("copy failed");
  } finally {
    document.body.removeChild(textarea);
  }
}

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await copyText(text);
      setState("copied");
    } catch {
      setState("error");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  };

  const label = state === "copied" ? "Copied" : state === "error" ? "Copy failed" : "Copy";

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={state === "copied" ? "Copied to clipboard" : "Copy response"}
      title={label}
      className={`inline-flex items-center gap-1 rounded-md border border-border/60 bg-secondary/40 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground ${
        state === "copied"
          ? "border-primary/50 text-primary"
          : state === "error"
            ? "border-destructive/50 text-destructive"
            : ""
      } ${className}`}
    >
      {state === "copied" ? (
        <Check className="h-3 w-3" />
      ) : state === "error" ? (
        <AlertCircle className="h-3 w-3" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
      <span>{label}</span>
    </button>
  );
}
