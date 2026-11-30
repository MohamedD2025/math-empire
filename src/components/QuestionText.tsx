import { Fragment, type ReactNode } from "react";
import type { QuestionDiagram } from "@/lib/question-diagrams";

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "ˣ": "x", "⁺": "+", "⁻": "−", "⁽": "(", "⁾": ")" };
const SUP_RUN = /([⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾]+)/g;

/** Math expression: always LTR; unicode superscripts and ^n become real superscripts. */
export function MathExpr({ value }: { value: string }) {
  const normalized = value.replace(SUP_RUN, (run) => `^{${[...run].map((c) => SUP[c]).join("")}}`).replace(/\^([A-Za-z0-9]+)/g, "^{$1}");
  const parts = normalized.split(/\^\{([^}]*)\}/g);
  return (
    <bdi dir="ltr" className="inline-block whitespace-nowrap font-semibold text-foreground" style={{ unicodeBidi: "isolate" }}>
      {parts.map((p, i) => (i % 2 ? <sup key={i} className="text-[0.7em]">{p.replace(/^\((.*)\)$/, "$1")}</sup> : <Fragment key={i}>{p}</Fragment>))}
    </bdi>
  );
}

/** Arabic text where backticked segments are math. */
export function QuestionText({ text }: { text: string }): ReactNode {
  return text.split(/`([^`]+)`/g).map((p, i) => (i % 2 ? <MathExpr key={i} value={p} /> : <Fragment key={i}>{p}</Fragment>));
}

export type TestQuestion = { id: number; text: string; options: string[]; answer: number; selected?: number; diagrams?: QuestionDiagram[] };

export const fmt = (opt: string) => (/[\u0600-\u06FF]/.test(opt) ? opt : String.fromCharCode(96) + opt + String.fromCharCode(96));
