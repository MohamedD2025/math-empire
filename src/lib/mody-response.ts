/** Convert common LaTeX fragments into readable plain-text math for chat. */
export function cleanModyResponse(response: string): string {
  let text = response
    .replace(/\\\(|\\\)|\\\[|\\\]/g, "")
    .replace(/\$+/g, "")
    .replace(/\\\\/g, "\n")
    .replace(/\\([{}_%#&])/g, "$1")
    .replace(/\\,/g, " ")
    .replace(/\\!/g, "")
    .replace(/\\quad\b/g, " ")
    .replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, "");

  const grouped = (value: string) => {
    const trimmed = value.trim();
    return /^[A-Za-z0-9π]+$/.test(trimmed) ? trimmed : `(${trimmed})`;
  };

  for (let pass = 0; pass < 8; pass += 1) {
    const previous = text;
    text = text
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_match, numerator: string, denominator: string) =>
        `${grouped(numerator)}/${grouped(denominator)}`,
      )
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_match, value: string) => `√(${value.trim()})`)
      .replace(/\\(?:text|mathrm|mathbf|operatorname|boxed)\s*\{([^{}]*)\}/g, "$1");
    if (text === previous) break;
  }

  return text
    .replace(/\\(?:times|cdot)\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\pm\b/g, "±")
    .replace(/\\(?:leq|le)\b/g, "<=")
    .replace(/\\(?:geq|ge)\b/g, ">=")
    .replace(/\\(?:neq|ne)\b/g, "!=")
    .replace(/\\(?:implies|Rightarrow|Longrightarrow)\b/g, "إذن")
    .replace(/\\(?:rightarrow|to)\b/g, "إلى")
    .replace(/\\(?:dots|ldots|cdots)\b/g, "...")
    .replace(/\\pi\b/g, "π")
    .replace(/\\infty\b/g, "ما لا نهاية")
    .replace(/⇒|⟹/g, "إذن")
    .replace(/∑/g, "مجموع")
    .replace(/⊂|⊆/g, "جزء من")
    .replace(/\\(?:left|right|displaystyle|textstyle)\b/g, "")
    .replace(/\\[A-Za-z]+/g, "")
    .replace(/\^\{([^{}]+)\}/g, "^$1")
    .replace(/_\{([^{}]+)\}/g, "_$1")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}