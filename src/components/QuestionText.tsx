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
const SUP_PATTERN = /^{([^{}]*)}/g;

type SplitExpression = { terms: string[]; operators: string[] };

function normalizeMathNotation(value: string) {
  return value
    .replace(SUP_RUN, (run) => `^{${[...run].map((char) => SUP[char]).join("")}}`)
    .replace(/\^(\([^()]*\)|[A-Za-z0-9]+)/g, "^{$1}");
}

/** Split only at operators outside parentheses and exponent groups. */
function splitAtTopLevel(
  value: string,
  isOperator: (char: string) => boolean,
): SplitExpression {
  const terms: string[] = [];
  const operators: string[] = [];
  let parentheses = 0;
  let braces = 0;
  let start = 0;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i]!;
    if (char === "(") parentheses += 1;
    else if (char === ")") parentheses = Math.max(0, parentheses - 1);
    else if (char === "{") braces += 1;
    else if (char === "}") braces = Math.max(0, braces - 1);

    if (parentheses !== 0 || braces !== 0 || !isOperator(char)) continue;

    // A leading sign or a sign after another operator belongs to the next number.
    if (char === "-" || char === "−" || char === "+") {
      const previous = value.slice(0, i).trimEnd().slice(-1);
      if (!previous || "(+-−*/×÷".includes(previous)) continue;
    }

    terms.push(value.slice(start, i).trim());
    operators.push(char);
    start = i + 1;
  }

  if (operators.length === 0) return { terms: [value.trim()], operators: [] };
  terms.push(value.slice(start).trim());
  return { terms, operators };
}

function findClosingParenthesis(value: string, start: number): number {
  let depth = 0;
  for (let i = start; i < value.length; i += 1) {
    if (value[i] === "(") depth += 1;
    else if (value[i] === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function renderMathAtom(value: string, keyPrefix: string): ReactNode {
  const parts: ReactNode[] = [];
  let plainStart = 0;
  let i = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) parts.push(value.slice(plainStart, end));
  };

  while (i < value.length) {
    if (value[i] === "(") {
      const close = findClosingParenthesis(value, i);
      if (close > i) {
        flushPlain(i);
        parts.push("(");
        parts.push(renderMathExpression(value.slice(i + 1, close), `${keyPrefix}-group-${i}`));
        parts.push(")");
        i = close + 1;
        plainStart = i;
        continue;
      }
    }

    if (value.startsWith("^{", i)) {
      const close = value.indexOf("}", i + 2);
      if (close !== -1) {
        flushPlain(i);
        const exponent = value
          .slice(i + 2, close)
          .replace(/^\((.*)\)$/s, "$1");
        parts.push(
          <sup key={`${keyPrefix}-sup-${i}`} className="text-[0.7em] leading-none">
            {renderMathExpression(exponent, `${keyPrefix}-exponent-${i}`)}
          </sup>,
        );
        i = close + 1;
        plainStart = i;
        continue;
      }
    }

    i += 1;
  }

  flushPlain(value.length);
  return parts;
}

function renderMathProduct(value: string, keyPrefix: string): ReactNode {
  const { terms, operators } = splitAtTopLevel(value, (char) =>
    ["/", "÷", "×", "*"].includes(char),
  );
  if (operators.length === 0) return renderMathAtom(terms[0] ?? "", keyPrefix);

  let current: ReactNode = renderMathAtom(terms[0] ?? "", `${keyPrefix}-term-0`);
  const beforeCurrent: ReactNode[] = [];

  operators.forEach((operator, index) => {
    const next = renderMathAtom(terms[index + 1] ?? "", `${keyPrefix}-term-${index + 1}`);
    if (operator === "/" || operator === "÷") {
      current = (
        <span
          key={`${keyPrefix}-fraction-${index}`}
          className="mx-[0.1em] inline-flex translate-y-[0.08em] flex-col items-stretch align-middle text-[0.85em] leading-tight"
        >
          <span className="px-[0.12em] pb-[0.08em] text-center">{current}</span>
          <span className="border-t border-current px-[0.12em] pt-[0.08em] text-center">
            {next}
          </span>
        </span>
      );
    } else {
      beforeCurrent.push(
        <Fragment key={`${keyPrefix}-multiply-left-${index}`}>{current}</Fragment>,
        <span key={`${keyPrefix}-operator-${index}`} className="whitespace-pre">
          {operator === "*" ? " × " : ` ${operator} `}
        </span>,
      );
      current = next;
    }
  });

  return (
    <>
      {beforeCurrent}
      {current}
    </>
  );
}

function renderMathExpression(value: string, keyPrefix: string): ReactNode {
  const { terms, operators } = splitAtTopLevel(value, (char) => char === "+" || char === "-" || char === "−");
  if (operators.length === 0) return renderMathProduct(terms[0] ?? "", keyPrefix);

  return (
    <>
      {terms.map((term, index) => (
        <Fragment key={`${keyPrefix}-sum-term-${index}`}>
          {index > 0 ? (
            <span className="whitespace-pre">{ ` ${operators[index - 1]} `}</span>
          ) : null}
          {renderMathProduct(term, `${keyPrefix}-sum-${index}`)}
        </Fragment>
      ))}
    </>
  );
}

/** Render powers as superscripts and slash division as a stacked fraction. */
export function MathExpr({ value }: { value: string }) {
  const normalized = normalizeMathNotation(value);
  return (
    <bdi
      dir="ltr"
      className="inline-block whitespace-nowrap font-semibold text-foreground"
      style={{ unicodeBidi: "isolate" }}
    >
      {renderMathExpression(normalized, "math")}
    </bdi>
  );
}

/** Render exponent notation and simple fractions in ordinary question text too. */
function renderPlainText(value: string, keyPrefix: string): ReactNode[] {
  const atom = String.raw`(?:\\([^()\\n]+\\)|[A-Za-z0-9٠-٩⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾√π]+)`;
  const fractionPattern = new RegExp(`(${atom}(?:\\s*(?:/|÷)\\s*${atom})+)|(\\^(?:\\([^()]*\\)|[A-Za-z0-9]+)|[⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾]+)`, "g");
  const parts: ReactNode[] = [];
  let last = 0;

  for (const match of value.matchAll(fractionPattern)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(value.slice(last, start));

    if (match[1]) {
      parts.push(<MathExpr key={`${keyPrefix}-fraction-${start}`} value={match[1]} />);
    } else {
      const token = match[2] ?? "";
      const exponent = token.startsWith("^")
        ? token.slice(1).replace(/^\((.*)\)$/, "$1")
        : [...token].map((char) => SUP[char]).join("");
      parts.push(
        <sup key={`${keyPrefix}-sup-${start}`} className="text-[0.7em] leading-none">
          {exponent}
        </sup>,
      );
    }
    last = start + match[0].length;
  }

  if (last < value.length) parts.push(value.slice(last));
  return parts;
}

/** Arabic question text with inline math, superscripts, and stacked fractions. */
export function QuestionText({ text }: { text: string }): ReactNode {
  return text
    .split(/\`([^\`]+)\`/g)
    .flatMap((part, index) =>
      index % 2
        ? [<MathExpr key={index} value={part} />]
        : renderPlainText(part, String(index)),
    );
}
