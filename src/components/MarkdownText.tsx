import { Fragment, type ReactNode } from "react";
import { detectDir } from "@/lib/text-direction";

/** Renders bold spans inside a line of markdown-ish text. */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={`${keyPrefix}-${i}`} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment>
    ),
  );
}

/**
 * Minimal markdown renderer for assistant replies: headings, bold, and bullet/numbered lists.
 * Intentionally dependency-free so we keep the existing bundle.
 */
export function MarkdownText({ text, perLineDir = false }: { text: string; perLineDir?: boolean }) {
  // perLineDir: give each line its own dominant direction (used by MODY for mixed Arabic/English).
  const d = (s: string) => (perLineDir ? detectDir(s) : "auto");
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let listKey = 0;

  const flushList = () => {
    if (!list.length) return;
    const items = list;
    list = [];
    blocks.push(
      <ul
        key={`ul-${listKey++}`}
        dir={perLineDir ? detectDir(items.join(" ")) : undefined}
        className="ms-4 list-disc space-y-1.5 text-muted-foreground"
      >
        {items.map((item, i) => (
          <li key={i} dir={d(item)} className="text-start leading-relaxed">
            {inline(item, `li-${listKey}-${i}`)}
          </li>
        ))}
      </ul>,
    );
  };

  lines.forEach((raw, index) => {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushList();
      return;
    }

    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushList();
      blocks.push(
        <p
          key={`q-${index}`}
          dir={d(quote[1] ?? "")}
          className="border-s-2 border-primary/50 ps-3 text-start leading-relaxed text-foreground/90"
        >
          {quote[1]?.trim() ? inline(quote[1], `q-${index}`) : "\u00A0"}
        </p>,
      );
      return;
    }

    const bullet = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      list.push(bullet[1] ?? "");
      return;
    }

    flushList();

    const heading = line.match(/^\s*(?:#{1,4}\s+)?\*\*(.+?)\*\*:?\s*$/);
    if (heading) {
      blocks.push(
        <h4
          key={`h-${index}`}
          dir={d(heading[1] ?? "")}
          className="pt-1 text-start text-xs font-semibold uppercase tracking-wide text-primary"
        >
          {heading[1]}
        </h4>,
      );
      return;
    }

    const hashHeading = line.match(/^\s*#{1,4}\s+(.*)$/);
    if (hashHeading) {
      blocks.push(
        <h4
          key={`h-${index}`}
          dir={d(hashHeading[1] ?? "")}
          className="pt-1 text-start text-xs font-semibold uppercase tracking-wide text-primary"
        >
          {hashHeading[1]}
        </h4>,
      );
      return;
    }

    blocks.push(
      <p
        key={`p-${index}`}
        dir={d(line)}
        className="text-start leading-relaxed text-muted-foreground"
      >
        {inline(line, `p-${index}`)}
      </p>,
    );
  });

  flushList();

  return (
    <div dir={detectDir(text)} className="space-y-2.5 text-sm">
      {blocks}
    </div>
  );
}
