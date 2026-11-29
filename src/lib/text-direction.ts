const ARABIC = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const LATIN = /[A-Za-z]/g;

/** Dominant writing direction of a text (Arabic/Hebrew letters vs Latin letters). */
export function detectDir(text: string): "rtl" | "ltr" {
  const rtl = (text.match(ARABIC) ?? []).length;
  const ltr = (text.match(LATIN) ?? []).length;
  return rtl > 0 && rtl >= ltr ? "rtl" : "ltr";
}
