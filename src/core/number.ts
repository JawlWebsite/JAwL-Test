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

/** Joules in kilowatt-hours, for reading. */
export function kwh(joules: string): string {
  const value = Number(joules) / 3600000;
  return value > 0 && value < 0.01
    ? "< 0.01"
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const units: [number, string][] = [
  [1e5, "MJ"],
  [1e3, "kJ"],
  [0, "J"],
];
const size: Record<string, number> = { MJ: 1e6, kJ: 1e3, J: 1 };

/** The one place that chooses how energy reads: MJ, or kJ and J for small amounts. */
export function energy(joules: string | number): {
  text: string;
  /** False when reading it back would not give the same joules. */
  exact: boolean;
} {
  const value = Number(joules);
  if (!String(joules).trim() || !Number.isFinite(value))
    return { text: joules + " J", exact: true };
  const unit = value
    ? units.find(([from]) => Math.abs(value) >= from)![1]
    : "MJ";
  const shown = value / size[unit];
  const short = Number(shown.toFixed(2));
  return {
    text:
      short.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + unit,
    exact: Math.abs(short - shown) <= Math.abs(shown) * 1e-12,
  };
}
