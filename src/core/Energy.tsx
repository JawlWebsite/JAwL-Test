import { Fragment } from "react";
import type { Screen } from "./types";
import { energy, figure, kwh } from "./number";

/** The parts of an energy amount: MJ, kWh and, on request, the joules that rounding hides. */
function parts(
  t: Screen["t"],
  joules: string | number,
  exact = false,
): string[] {
  const main = energy(joules);
  const list = [main.text];
  if (Math.abs(Number(joules)) >= 36000)
    list.push(kwh(String(joules)) + " " + t("kwhUnit"));
  if (exact && !main.exact) list.push(figure(joules) + " J");
  return list;
}

export function Energy({
  t,
  joules,
  exact,
}: {
  t: Screen["t"];
  joules: string | number;
  exact?: boolean;
}) {
  return (
    <span className="energy">
      {parts(t, joules, exact).map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="dot"> · </span>}
          <bdi>{part}</bdi>
        </Fragment>
      ))}
    </span>
  );
}

/** The same amount where only plain text fits, such as a confirmation. */
export function energyText(t: Screen["t"], joules: string | number): string {
  return parts(t, joules, true).join(" · ");
}
