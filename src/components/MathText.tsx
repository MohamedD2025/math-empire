import { detectDir } from "@/lib/text-direction";

// Runs of math-like characters (digits, latin letters, operators, brackets) are isolated as LTR,
// so Arabic words such as "و" never get pulled inside an expression.
const MATH_RUN =
  /[0-9A-Za-z^()[\]{}+\-*/=<>.,²³√π×÷|!%_ ]*[0-9^=+\-*/×÷√²³][0-9A-Za-z^()[\]{}+\-*/=<>.,²³√π×÷|!%_ ]*/g;

export function MathText({ text, className = "" }: { text: string; className?: string }) {
  const dir = detectDir(text);
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MATH_RUN)) {
    const raw = m[0];
    const start = m.index ?? 0;
    const lead = raw.length - raw.trimStart().length;
    const core = raw.trim();
    if (!core) continue;
    const s = start + lead;
    if (s > last) parts.push(text.slice(last, s));
    parts.push(
      <bdi
        key={s}
        dir="ltr"
        className="font-mono whitespace-nowrap"
        style={{ unicodeBidi: "isolate" }}
      >
        {core}
      </bdi>,
    );
    last = s + core.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <span dir={dir} className={className}>
      {parts}
    </span>
  );
}
