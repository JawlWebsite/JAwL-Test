import type { Screen } from "../core/types";
import { figure } from "../core/number";

export type RewardLimits = {
  rewardPolicy?: number;
  dailyCap?: number;
  weeklyCap?: number;
};

const limits = [
  { key: "dailyCap", enough: "dailyEnough", low: "dailyLow" },
  { key: "weeklyCap", enough: "weeklyEnough", low: "weeklyLow" },
] as const;

/** Without a daily or weekly limit the server never approves a report by itself. */
export const unlimited = (data: RewardLimits) =>
  !limits.some(({ key }) => data[key]);

/** Opens an action without limits with a daily one, equal to its cap per report. The
    Founder sees it in the form, may change or clear it, and nothing applies unpublished. */
export const withLimit = <D extends RewardLimits & { cap: number }>(data: D): D =>
  unlimited(data) && !data.rewardPolicy ? { ...data, dailyCap: data.cap } : data;

/** What the limits mean for a report worth these points, in thousandths as the server counts. */
export function limitNotes(
  t: Screen["t"],
  data: RewardLimits,
  points: string | number,
) {
  if (unlimited(data)) return [{ low: true, text: t("noLimits") }];
  const one = Math.round(Number(points) * 1000);
  if (!(one > 0)) return [];
  return limits.flatMap(({ key, enough, low }) => {
    if (!data[key]) return [];
    const times = Math.floor(Math.round(data[key] * 1000) / one);
    return [
      times
        ? { low: false, text: t(enough) + " " + figure(times) }
        : { low: true, text: t(low) },
    ];
  });
}

export function Limits({
  t,
  data,
  change,
}: Screen & {
  data: RewardLimits;
  change?: (patch: RewardLimits) => void;
}) {
  if (!change && unlimited(data)) return null;
  return (
    <section className="rewardLimits">
      {data.rewardPolicy && (
        <strong>
          {t("catalogPolicy")} · v{data.rewardPolicy}
        </strong>
      )}
      <p>{t("limitScope")}</p>
      {limits.map(({ key }) =>
        change ? (
          <label key={key}>
            {t(key)}
            <input
              type="number"
              min="0.001"
              max="1000000000000"
              step="0.001"
              value={data[key] ?? ""}
              onChange={(e) =>
                change({
                  [key]:
                    e.target.value === "" ? undefined : e.target.valueAsNumber,
                })
              }
            />
          </label>
        ) : (
          data[key] !== undefined && (
            <p key={key}>
              {t(key)} · {figure(data[key])}
            </p>
          )
        ),
      )}
      {change && unlimited(data) && <p>{t("noLimits")}</p>}
    </section>
  );
}
