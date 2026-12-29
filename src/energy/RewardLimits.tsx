import type { Screen } from "../core/types";
import { figure } from "../core/number";

export type RewardLimits = {
  rewardPolicy?: number;
  dailyCap?: number;
  weeklyCap?: number;
};

export function Limits({
  t,
  data,
  change,
}: Screen & {
  data: RewardLimits;
  change?: (patch: RewardLimits) => void;
}) {
  if (!change && !data.dailyCap && !data.weeklyCap) return null;
  return (
    <section className="rewardLimits">
      {data.rewardPolicy && (
        <strong>
          {t("catalogPolicy")} · v{data.rewardPolicy}
        </strong>
      )}
      <p>{t("limitScope")}</p>
      {(["dailyCap", "weeklyCap"] as const).map((key) =>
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
    </section>
  );
}
