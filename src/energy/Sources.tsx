import type { Copy, Language, Screen } from "../core/types";
import type { Expression } from "./expression";
import { figure } from "../core/number";

type Coefficient = {
  key: string;
  label: Copy;
  value: number;
  unit: string;
  source: string;
};
export type Sources = { references?: string; coefficients?: Coefficient[] };

function used(expr: Expression, key: string): boolean {
  return Array.isArray(expr)
    ? expr.slice(1).some((child) => used(child, key))
    : expr === key;
}

export function SourceEditor({
  t,
  data,
  formula,
  change,
  required,
}: Screen & {
  required?: boolean;
  data: Sources;
  formula: Expression;
  change: (data: Sources) => void;
}) {
  const items = data.coefficients ?? [];
  const next = Array.from({ length: 12 }, (_, i) => "@" + (i + 1)).find(
    (key) => !items.some((x) => x.key === key),
  );
  return (
    <section className="sources">
      <h3>{t("calculationSources")}</h3>
      <p>{t("sourceHint")}</p>
      <label>
        {t(required ? "requiredSources" : "referenceList")}
        <textarea
          dir="auto"
          maxLength={2000}
          value={data.references ?? ""}
          onChange={(e) => change({ references: e.target.value || undefined })}
        />
      </label>
      {items.map((c) => {
        const set = (patch: Partial<Coefficient>) =>
          change({
            coefficients: items.map((item) =>
              item.key === c.key ? { ...c, ...patch } : item,
            ),
          });
        const locked = used(formula, c.key);
        return (
          <fieldset key={c.key}>
            <legend>
              {t("coefficient")} {c.key}
            </legend>
            {(["he", "en"] as const).map((l) => (
              <label key={l}>
                {t("coefficientName")} · {l}
                <input
                  dir={l === "he" ? "rtl" : "ltr"}
                  maxLength={80}
                  value={c.label[l]}
                  onChange={(e) =>
                    set({ label: { ...c.label, [l]: e.target.value } })
                  }
                />
              </label>
            ))}
            <label>
              {t("coefficientValue")}
              <input
                type="number"
                step="any"
                value={Number.isFinite(c.value) ? c.value : ""}
                onChange={(e) => set({ value: e.target.valueAsNumber })}
              />
            </label>
            <label>
              {t("coefficientUnit")}
              <input
                dir="auto"
                maxLength={60}
                value={c.unit}
                onChange={(e) => set({ unit: e.target.value })}
              />
            </label>
            <label>
              {t("coefficientSource")}
              <textarea
                dir="auto"
                maxLength={500}
                value={c.source}
                onChange={(e) => set({ source: e.target.value })}
              />
            </label>
            <button
              disabled={locked}
              onClick={() =>
                change({ coefficients: items.filter((x) => x.key !== c.key) })
              }
            >
              {t("remove")}
            </button>
            {locked && <p>{t("coefficientUsed")}</p>}
          </fieldset>
        );
      })}
      <button
        disabled={!next}
        onClick={() =>
          next &&
          change({
            coefficients: [
              ...items,
              {
                key: next,
                label: { he: "", en: "" },
                unit: "",
                source: "",
                value: NaN,
              },
            ],
          })
        }
      >
        {t("addCoefficient")}
      </button>
    </section>
  );
}

export function SourceList({ t, data }: Screen & { data: Sources }) {
  const lang = t("languageCode") as Language;
  if (!data.references && !data.coefficients?.length) return null;
  return (
    <section className="sources">
      <h4>{t("calculationSources")}</h4>
      {data.references && (
        <p dir="auto" style={{ whiteSpace: "pre-wrap" }}>
          {data.references}
        </p>
      )}
      {data.coefficients?.map((c) => (
        <p key={c.key}>
          <strong>{c.label[lang]}</strong> ·{" "}
          <bdi>
            {figure(c.value)} {c.unit}
          </bdi>
          <br />
          <bdi>{c.source}</bdi>
        </p>
      ))}
    </section>
  );
}
