const places = 12;

/** Exact sum of nonnegative decimal numbers, which arrive as text. */
export function total(values: string[]): string {
  let sum = 0n;
  for (const value of values) {
    const [whole, fraction = ""] = value.split(".");
    sum += BigInt(whole + fraction.padEnd(places, "0"));
  }
  const digits = String(sum).padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return digits.slice(0, -places) + (fraction && "." + fraction);
}
