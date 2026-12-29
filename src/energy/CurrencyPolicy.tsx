import { useState } from "react";
import { C, must, sb } from "../api";
import { figure } from "../core/number";
import type { Screen } from "../core/types";

type Rule = {
  version: number;
  rate: number;
  /** Points for each approved report. Null when the points follow the energy. */
  fixed: number | null;
  per_day: number | null;
  created_at: string;
};
const amount = (text: string, most: number) =>
  /^\d{1,13}(\.\d{1,3})?$/.test(text) &&
  Number(text) >= 0.001 &&
  Number(text) <= most;

export function CurrencyPolicy({ t }: Screen) {
  const [rows, setRows] = useState<Rule[]>([]);
  const [draft, setDraft] = useState({
    byEnergy: true,
    rate: "",
    fixed: "1",
    perDay: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const current = rows[0];
  const next = {
    rate: Number(draft.rate),
    fixed: draft.byEnergy ? null : Number(draft.fixed),
    per_day: draft.perDay === "" ? null : Number(draft.perDay),
  };
  const valid =
    (draft.byEnergy ? amount(draft.rate, 1e12) : amount(draft.fixed, 1e6)) &&
    (draft.perDay === "" ||
      (/^\d{1,4}$/.test(draft.perDay) &&
        Number(draft.perDay) >= 1 &&
        Number(draft.perDay) <= 1000));
  const changed =
    !!current &&
    (next.rate !== Number(current.rate) ||
      next.fixed !== current.fixed ||
      next.per_day !== current.per_day);
  const describe = (r: Pick<Rule, "rate" | "fixed" | "per_day">) =>
    [
      r.fixed === null
        ? "1 " + t("pointsName") + " = " + figure(r.rate) + " J"
        : t("rewardFixed") + " · " + figure(r.fixed) + " " + t("pointsName"),
      r.per_day !== null && t("reportsPerDay") + " · " + r.per_day,
    ]
      .filter(Boolean)
      .join(" · ");
  async function load(publish = false) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      if (publish && current)
        await must(
          sb.rpc("set_reward_rule", {
            c: C,
            expected: current.version,
            new_rate: draft.rate,
            new_fixed: draft.byEnergy ? null : draft.fixed,
            new_per_day: next.per_day,
            confirmed: true,
          }),
        );
      const data: Rule[] = await must(
        sb
          .from("currency_rates")
          .select("version,rate,fixed,per_day,created_at")
          .eq("community_id", C)
          .order("version", { ascending: false })
          .limit(20),
      );
      if (!data.length) throw Error();
      setRows(data);
      setDraft({
        byEnergy: data[0].fixed === null,
        rate: String(data[0].rate),
        fixed: String(data[0].fixed ?? 1),
        perDay: String(data[0].per_day ?? ""),
      });
    } catch {
      setError(true);
      setRows([]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="currencyPolicy"
      onToggle={(e) => {
        if (e.currentTarget.open && e.target === e.currentTarget) void load();
      }}
    >
      <summary>{t("currencyPolicy")}</summary>
      <p>{t("currencyHint")}</p>
      {error && <p role="alert">{t("decisionFailed")}</p>}
      <button type="button" disabled={busy} onClick={() => void load()}>
        {t("refreshNotices")}
      </button>
      {current && (
        <>
          <p className="currentRule">
            {t("currentRule")} · v{current.version} ·{" "}
            <bdi>{describe(current)}</bdi>
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                valid &&
                changed &&
                confirm(
                  [
                    t("confirmPublish"),
                    describe(current),
                    "↓",
                    describe(next),
                  ].join("\n"),
                )
              )
                void load(true);
            }}
          >
            <label>
              {t("rewardMode")}
              <select
                disabled={busy}
                value={draft.byEnergy ? "energy" : "fixed"}
                onChange={(e) =>
                  setDraft({ ...draft, byEnergy: e.target.value === "energy" })
                }
              >
                <option value="fixed">{t("rewardFixed")}</option>
                <option value="energy">{t("rewardByEnergy")}</option>
              </select>
            </label>
            <label>
              {t(draft.byEnergy ? "rate" : "pointsPerReport")}
              <input
                required
                inputMode="decimal"
                dir="ltr"
                maxLength={17}
                disabled={busy}
                value={draft.byEnergy ? draft.rate : draft.fixed}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    [draft.byEnergy ? "rate" : "fixed"]: e.target.value,
                  })
                }
              />
            </label>
            <label>
              {t("reportsPerDay")} {t("optionalNote")}
              <input
                inputMode="numeric"
                dir="ltr"
                maxLength={4}
                disabled={busy}
                value={draft.perDay}
                onChange={(e) => setDraft({ ...draft, perDay: e.target.value })}
              />
            </label>
            <p role="status">
              {!valid ? (
                t("ruleRange")
              ) : draft.byEnergy ? (
                <>
                  {t("conversionPreview")}{" "}
                  <bdi dir="ltr">
                    1,000,000 J ≈ {Number((1e6 / next.rate).toPrecision(10))}{" "}
                    {t("pointsName")}
                  </bdi>
                </>
              ) : (
                t("fixedNote")
              )}
            </p>
            <button disabled={busy || !valid || !changed}>
              {t("publish")}
            </button>
          </form>
          <details>
            <summary>{t("rateHistory")}</summary>
            <ol>
              {rows.map((r) => (
                <li key={r.version}>
                  v{r.version} · <bdi>{describe(r)}</bdi> ·{" "}
                  <bdi dir="ltr">{new Date(r.created_at).toISOString()}</bdi>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </details>
  );
}
