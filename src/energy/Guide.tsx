import type { Copy, Language, Screen } from "../core/types";

export const photoOptions = [
  "photoActivity",
  "photoQuantity",
  "photoReading",
] as const;
export type PhotoCheck = (typeof photoOptions)[number];

const copyKeys = [
  "category",
  "description",
  "instructions",
  "evidence",
] as const;
export type Guide = Partial<Record<(typeof copyKeys)[number], Copy>> & {
  position?: number;
  icon?: string;
};

export function GuideEditor({
  t,
  guide = {},
  change,
}: Screen & { guide?: Guide; change: (value: Guide) => void }) {
  return (
    <details className="guideEditor">
      <summary>{t("actionGuide")}</summary>
      <label>
        {t("actionPosition")}
        <input
          type="number"
          min={0}
          max={9999}
          step={1}
          value={guide.position ?? 0}
          onChange={(e) =>
            change({ ...guide, position: Number(e.target.value) })
          }
        />
      </label>
      <label>
        {t("actionIcon")}
        <select
          value={guide.icon ?? ""}
          onChange={(e) =>
            change({ ...guide, icon: e.target.value || undefined })
          }
        >
          <option value="">{t("unset")}</option>
          {["🌱", "💧", "☀", "🚲", "⚡", "♻"].map((icon) => (
            <option key={icon}>{icon}</option>
          ))}
        </select>
      </label>
      <p>{t("evidenceRule")}</p>
      {copyKeys.map((key) => {
        const value = guide[key] ?? { he: "", en: "" };
        return (
          <fieldset key={key}>
            <legend>{t(key)}</legend>
            {guide[key] && (!value.en.trim() || !value.he.trim()) && (
              <p>{t("bothLanguages")}</p>
            )}
            {(["he", "en"] as const).map((l) => (
              <label key={l}>
                {l === "he" ? "עברית" : "English"}
                <textarea
                  rows={key === "category" ? 1 : 3}
                  dir={l === "he" ? "rtl" : "ltr"}
                  lang={l}
                  maxLength={key === "category" ? 60 : 1000}
                  value={value[l]}
                  onChange={(e) => {
                    const pair = { ...value, [l]: e.target.value };
                    change({
                      ...guide,
                      [key]: pair.en || pair.he ? pair : undefined,
                    });
                  }}
                />
              </label>
            ))}
          </fieldset>
        );
      })}
      <h4>{t("preview")}</h4>
      <Guidance t={t} guide={guide} />
    </details>
  );
}

export function Guidance({ t, guide }: Screen & { guide?: Guide }) {
  if (!guide) return null;
  const lang = t("languageCode") as Language;
  return (
    <section className="guidance">
      {(guide.icon || guide.category) && (
        <strong>
          {guide.icon} {guide.category?.[lang]}
        </strong>
      )}
      {guide.description && <p>{guide.description[lang]}</p>}
      {guide.instructions && <p>{guide.instructions[lang]}</p>}
      {guide.evidence && (
        <p className="card">
          <strong>{t("evidence")}</strong>
          <br />
          {guide.evidence[lang]}
        </p>
      )}
    </section>
  );
}
