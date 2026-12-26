/** Amounts of an auction as people say them: "1,250 pts", "₹2.5 lakh". */
const trim = (n: number) => String(Math.round(n * 100) / 100);

/** Units written in front of the number. */
const isSymbol = (unit: string) => /^[₹$€£৳]|^Rs/i.test(unit);

export const amountText = (n: number, unit: string): string => {
  const sign = n < 0 ? "-" : "";
  const value = Math.abs(n);
  let text = value.toLocaleString("en-IN");
  // Shortened only when nothing is lost.
  if (isSymbol(unit) && /^[₹]|^Rs/i.test(unit)) {
    if (value >= 1e7 && value % 1e5 === 0) text = `${trim(value / 1e7)} crore`;
    else if (value >= 1e5 && value % 1e3 === 0) text = `${trim(value / 1e5)} lakh`;
  }
  return isSymbol(unit) ? `${sign}${unit}${text}` : `${sign}${text} ${unit}`;
};

/** Next to a name in a list: "₹4,500", but "4,500" without "pts" every time. */
export const shortAmount = (n: number, unit: string): string => (isSymbol(unit) ? amountText(n, unit) : n.toLocaleString("en-IN"));

/** Just the figure, for places that say the unit once. */
export const figure = (n: number): string => n.toLocaleString("en-IN");

/** "1,20,000", "1.2 lakh", "2cr", "50k" → a whole number; NaN when it isn't one. */
export const readAmount = (text: string): number => {
  const m = /^\s*[₹$€£]?\s*([\d,]*\.?\d+)\s*(k|thousand|l|lac|lakh|lakhs|cr|crore|crores|m)?\s*$/i.exec(text);
  if (!m) return NaN;
  const by: Record<string, number> = { k: 1e3, thousand: 1e3, l: 1e5, lac: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, m: 1e6 };
  const n = Number(m[1].replace(/,/g, "")) * (by[(m[2] ?? "").toLowerCase()] ?? 1);
  return Number.isSafeInteger(Math.round(n)) && Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : NaN;
};
