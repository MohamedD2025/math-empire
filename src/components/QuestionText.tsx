import { Fragment, type ReactNode } from "react";

const SUP: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  ˣ: "x",
  "⁺": "+",
  "⁻": "−",
  "⁽": "(",
  "⁾": ")",
};
const SUP_RUN = /([⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾]+)/g;

/** Math expression: always LTR; unicode superscripts and ^n become real superscripts. */
export function MathExpr({ value }: { value: string }) {
  const normalized = value
    .replace(SUP_RUN, (run) => `^{${[...run].map((c) => SUP[c]).join("")}}`)
    .replace(/\^(\([^()]*\)|[A-Za-z0-9]+)/g, "^{$1}");
  const parts = normalized.split(/\^\{([^}]*)\}/g);
  return (
    <bdi
      dir="ltr"
      className="inline-block whitespace-nowrap font-semibold text-foreground"
      style={{ unicodeBidi: "isolate" }}
    >
      {parts.map((p, i) =>
        i % 2 ? (
          <sup key={i} className="text-[0.7em]">
            {p.replace(/^\((.*)\)$/, "$1")}
          </sup>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </bdi>
  );
}

/** Render exponent notation in ordinary text too, not only inside backticks. */
function renderPlainText(value: string, keyPrefix: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const powerPattern = /\^(\([^()]*\)|[A-Za-z0-9]+)|([⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾]+)/g;
  let last = 0;
  for (const match of value.matchAll(powerPattern)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(value.slice(last, start));
    const exponent = match[1]
      ? match[1].replace(/^\((.*)\)$/, "$1")
      : [...(match[2] ?? "")].map((char) => SUP[char]).join("");
    parts.push(
      <sup key={`${keyPrefix}-sup-${start}`} className="text-[0.7em]">
        {exponent}
      </sup>,
    );
    last = start + match[0].length;
  }
  if (last < value.length) parts.push(value.slice(last));
  return parts;
}

/** Arabic question text with inline math and superscripts rendered consistently. */
export function QuestionText({ text }: { text: string }): ReactNode {
  return text
    .split(/`([^`]+)`/g)
    .flatMap((part, i) =>
      i % 2 ? [<MathExpr key={i} value={part} />] : renderPlainText(part, String(i)),
    );
}
