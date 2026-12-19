import type { Copy, Language } from "../core/types";

export const operators = ["+", "-", "*", "/", "min", "max"] as const;
export type Op = (typeof operators)[number];
export const comparisons = { if_gt: ">", if_gte: "≥", if_eq: "=" } as const;
export type Comparison = keyof typeof comparisons;
export type Expression =
  | string
  | number
  | [Op, Expression, Expression]
  | [Comparison, Expression, Expression, Expression, Expression];

// Display only. The database evaluates the expression and enforces all bounds.
export function describe(
  node: Expression,
  fields: { key: string; label: Copy; unit: string }[],
  lang: Language,
): string {
  if (typeof node === "number") return String(node);
  if (typeof node === "string") {
    const f = fields.find((x) => x.key === node);
    return f ? (f.label[lang] || node) + " [" + f.unit + "]" : node;
  }
  const [, a, b] = node;
  const left = describe(a, fields, lang),
    right = describe(b, fields, lang);
  if (node.length === 5) {
    const yes = describe(node[3], fields, lang),
      no = describe(node[4], fields, lang);
    const symbol = comparisons[node[0]];
    const test =
      left +
      " " +
      (lang === "he" ? "\u2066" + symbol + "\u2069" : symbol) +
      " " +
      right;
    return lang === "he"
      ? "(אם " + test + " אז " + yes + " אחרת " + no + ")"
      : "(if " + test + " then " + yes + " else " + no + ")";
  }
  const op = node[0];
  if (op === "min" || op === "max") return op + "(" + left + ", " + right + ")";
  return (
    "(" +
    left +
    " " +
    { "*": "×", "/": "÷", "+": "+", "-": "−" }[op] +
    " " +
    right +
    ")"
  );
}
