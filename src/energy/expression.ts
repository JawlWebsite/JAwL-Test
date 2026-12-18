import type { Copy, Language } from "../core/types";

export const operators = ["+", "-", "*", "/", "min", "max"] as const;
export type Op = (typeof operators)[number];
export type Expression = string | number | [Op, Expression, Expression];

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
  const [op, a, b] = node;
  const left = describe(a, fields, lang),
    right = describe(b, fields, lang);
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
