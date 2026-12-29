/**
 * A decimal amount for reading: digits in groups, without trailing zeros. It works on the
 * text, so no digit is lost or rounded. Both languages write 1,234.5 this way.
 */
export function figure(value: string | number): string {
  const text = String(value);
  if (!/^-?\d+(\.\d+)?$/.test(text)) return text;
  const [whole, fraction = ""] = text.split(".");
  const rest = fraction.replace(/0+$/, "");
  return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (rest && "." + rest);
}
