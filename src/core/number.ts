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

/** Joules in kilowatt-hours, for reading. The exact joules stay in the details. */
export function kwh(joules: string): string {
  const value = Number(joules) / 3600000;
  return value > 0 && value < 0.01
    ? "< 0.01"
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
