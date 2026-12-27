import { useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";
import { NAME } from "../core/name";

const keys = ["rate", "cap", "dailyCap", "weeklyCap"] as const;
type Terms = Record<(typeof keys)[number], number> & {
  rounding: "nearest" | "down";
};
type Policy = { version: number; terms: Terms };

export function CatalogRewards({
  t,
  apply,
}: Screen & { apply: (p: Terms & { rewardPolicy: number }) => void }) {
  const [open, expand] = useState(false);
  const [latest, setLatest] = useState<number>();
  const [source, setSource] = useState<Policy>();
  const [quote, show] = useState<string>();
  const [busy, working] = useState(false);
  const [dirty, changed] = useState(false);
  const [error, fail] = useState(false);
  const [sample, input] = useState("1000");
  const [values, edit] = useState({
    rate: "1000",
    cap: "",
    dailyCap: "",
    weeklyCap: "",
    rounding: "nearest",
  });
  function load(row: Policy) {
    setSource(row);
    show(undefined);
    changed(false);
    const d = row.terms;
    edit({
      rate: String(d.rate),
      cap: String(d.cap),
      dailyCap: String(d.dailyCap),
      weeklyCap: String(d.weeklyCap),
      rounding: d.rounding,
    });
  }
  async function read(version?: number) {
    if (busy || (dirty && !confirm(t("discardPolicy")))) return;
    working(true);
    fail(false);
    show(undefined);
    try {
      let q = sb
        .from("catalog_rewards")
        .select("version,terms")
        .eq("community_id", C);
      if (version !== undefined) q = q.eq("version", version);
      const rows = await must(
        q.order("version", { ascending: false }).limit(1),
      );
      if (version === undefined) setLatest(rows[0]?.version ?? 0);
      if (rows[0]) load(rows[0]);
      else if (version !== undefined) throw Error();
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  const terms: Terms = {
    rate: Number(values.rate),
    cap: Number(values.cap),
    dailyCap: Number(values.dailyCap),
    weeklyCap: Number(values.weeklyCap),
    rounding: values.rounding === "down" ? "down" : "nearest",
  };
  const valid =
    keys.every(
      (k) =>
        /^\d+(\.\d{1,3})?$/.test(values[k]) &&
        terms[k] >= 0.001 &&
        terms[k] <= 1e12,
    ) &&
    terms.cap <= terms.dailyCap &&
    terms.dailyCap <= terms.weeklyCap &&
    /^\d+(\.\d{1,12})?$/.test(sample) &&
    Number(sample) <= 1e18;
  async function run(save: boolean) {
    if (!valid || busy || latest === undefined) return;
    if (
      save &&
      (!quote ||
        !confirm(
          t("confirmPolicy") + " · " + sample + " J → " + quote + " " + NAME,
        ))
    )
      return;
    working(true);
    fail(false);
    const args = { c: C, terms, joules: sample };
    try {
      if (save) {
        const version = await must(
          sb.rpc("save_catalog_reward", {
            ...args,
            expected: latest,
            confirmed: quote,
          }),
        );
        setLatest(version);
        load({ version, terms });
      } else show(await must(sb.rpc("preview_catalog_reward", args)));
    } catch {
      fail(true);
      show(undefined);
    } finally {
      working(false);
    }
  }
  return (
    <details
      className="catalogRewards"
      onToggle={(e) => {
        expand(e.currentTarget.open);
        if (e.currentTarget.open && latest === undefined) void read();
      }}
    >
      <summary>{t("catalogPolicy")}</summary>
      <p>{t("policyGuide")}</p>
      {open && (
        <fieldset disabled={busy}>
          {source && (
            <>
              <legend>
                {t("policyBase")} · v{source.version}
              </legend>
              <div className="row">
                <button
                  type="button"
                  disabled={source.version <= 1}
                  onClick={() => read(source.version - 1)}
                >
                  {t("previousPolicy")}
                </button>
                <button
                  type="button"
                  disabled={source.version === latest}
                  onClick={() => read(source.version + 1)}
                >
                  {t("nextPolicy")}
                </button>
              </div>
            </>
          )}
          {keys
            .filter((k) => k !== "rate")
            .map((k) => (
              <label key={k}>
                {t(k)}
                <input
                  type="number"
                  min="0.001"
                  max="1000000000000"
                  step="0.001"
                  value={values[k]}
                  onChange={(e) => {
                    edit({ ...values, [k]: e.target.value });
                    changed(true);
                    show(undefined);
                  }}
                />
              </label>
            ))}
          <label>
            {t("rounding")}
            <select
              value={values.rounding}
              onChange={(e) => {
                edit({ ...values, rounding: e.target.value });
                changed(true);
                show(undefined);
              }}
            >
              <option value="nearest">{t("nearestPoint")}</option>
              <option value="down">{t("floorPoint")}</option>
            </select>
          </label>
          <label>
            {t("sampleJoules")}
            <input
              type="number"
              min="0"
              step="any"
              value={sample}
              onChange={(e) => {
                input(e.target.value);
                show(undefined);
              }}
            />
          </label>
          {!valid && <p>{t("policyBoundsHint")}</p>}
          <button
            type="button"
            disabled={!valid || latest === undefined}
            onClick={() => run(false)}
          >
            {t("policyPreview")}
          </button>
          {quote !== undefined && (
            <p role="status" dir="ltr">
              {sample} J → {quote} {NAME}
            </p>
          )}
          <button
            type="button"
            className="primary"
            disabled={!quote || !dirty}
            onClick={() => run(true)}
          >
            {t("savePolicy")}
          </button>
          {source && !dirty && (
            <button
              type="button"
              onClick={() =>
                apply({ ...source.terms, rewardPolicy: source.version })
              }
            >
              {t("usePolicy")} · v{source.version}
            </button>
          )}
          {error && (
            <p role="alert">
              {t("policyFailure")}{" "}
              <button type="button" onClick={() => read()}>
                {t("refreshNotices")}
              </button>
            </p>
          )}
        </fieldset>
      )}
    </details>
  );
}
