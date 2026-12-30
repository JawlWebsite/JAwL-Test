import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";
import firstActions from "./catalog.json";
import { catalog, fromTemplate, quoteError, type Action } from "./Designer";
import { withLimit } from "./RewardLimits";

const other: Copy = { he: "אחר", en: "Other" };
const blank = { he: "", en: "" };
/** An action whose saving is not measured. It earns what the reward rule gives a report. */
const unmeasured = "promoteIdea";
const start = (key: string) => {
  const action = fromTemplate(key || unmeasured);
  const { name, guide } = action.definition;
  return {
    key,
    action,
    name: key ? name : blank,
    evidence: (key && guide?.evidence) || blank,
    category: guide?.category ?? other,
    // 7 is once a day, without a weekly limit.
    weekly: key ? 1 : 7,
  };
};

/** The short way to add an action. Everything else is in the full editor. */
export function QuickAction({ t }: Screen) {
  const lang = t("languageCode") as Language;
  const second: Language = lang === "he" ? "en" : "he";
  const [draft, edit] = useState(() => start(""));
  const [saved, list] = useState<Action[]>([]);
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  const { key, action, name, evidence, category, weekly } = draft;
  const free = !key || key === unmeasured;
  const change = (patch: Partial<typeof draft>) => {
    edit({ ...draft, ...patch });
    message("");
  };
  useEffect(() => {
    const load = () =>
      catalog(false)
        .then(list)
        .catch(() => message("error"));
    void load();
    window.addEventListener("catalog-change", load);
    return () => window.removeEventListener("catalog-change", load);
  }, []);
  const categories = new Map<string, Copy>();
  for (const guide of [
    ...Object.values(firstActions).map((x) => x.guide),
    ...saved.map((x) => x.definition.guide),
    { category: other },
  ])
    if (guide?.category?.he)
      categories.set(guide.category.he, guide.category as Copy);
  // A text written in one language serves both until the other is filled in.
  const both = (text: Copy): Copy => ({
    he: text.he.trim() || text.en.trim(),
    en: text.en.trim() || text.he.trim(),
  });
  const write = (part: "name" | "evidence", l: Language, value: string) => {
    const text = { ...draft[part], [l]: value };
    // A ready translation no longer fits once the text itself is changed.
    const ready = key && start(key)[part];
    if (l === lang && ready && text[second] === ready[second])
      text[second] = "";
    change({ [part]: text });
  };
  async function publish() {
    working(true);
    message("");
    try {
      let d = action.definition;
      d = {
        ...d,
        name: both(name),
        guide: { ...d.guide, category, evidence: both(evidence) },
      };
      const preview = (definition: typeof d) =>
        must(
          sb.rpc("preview_action", {
            c: C,
            d: definition,
            inputs: action.sample,
          }),
        );
      let points: string;
      if (free) {
        // The limits follow the reward that the rule in force gives one report.
        points = (await preview(d)).points;
        const one = Number(points);
        if (!(one > 0)) return message("quickNoReward");
        d = {
          ...d,
          cap: one,
          dailyCap: one,
          weeklyCap: weekly < 7 ? one * weekly : undefined,
        };
      } else {
        d = withLimit(d);
        points = (await preview(d)).points;
      }
      const facts = [
        t("confirmPublish"),
        d.name[lang],
        free ? points + " " + t("pointsName") + " · " + t("noSaving") : "",
      ];
      if (!confirm(facts.filter(Boolean).join("\n"))) return;
      await must(
        sb.rpc("save_action", {
          c: C,
          a: action.action_id,
          expected_version: 0,
          d,
          inputs: action.sample,
          publish: true,
        }),
      );
      edit(start(""));
      message("quickDone");
      window.dispatchEvent(new Event("catalog-change"));
    } catch (e) {
      message(quoteError(e));
    } finally {
      working(false);
    }
  }
  const text = (l: Language) => (
    <>
      <label>
        {t("quickName")}
        {l !== lang && " · " + (l === "he" ? "עברית" : "English")}
        <input
          dir={l === "he" ? "rtl" : "ltr"}
          maxLength={100}
          value={name[l]}
          onChange={(e) => write("name", l, e.target.value)}
        />
      </label>
      <label>
        {t("quickPhoto")}
        {l !== lang && " · " + (l === "he" ? "עברית" : "English")}
        <textarea
          rows={2}
          dir={l === "he" ? "rtl" : "ltr"}
          maxLength={1000}
          value={evidence[l]}
          onChange={(e) => write("evidence", l, e.target.value)}
        />
      </label>
    </>
  );
  return (
    <details className="quick-action">
      <summary>{t("quickAction")}</summary>
      <fieldset disabled={busy}>
        <label>
          {t("quickStart")}
          <select
            value={key}
            onChange={(e) => {
              edit(start(e.target.value));
              message("");
            }}
          >
            <option value="">{t("quickNew")}</option>
            {Object.entries(firstActions).map(([k, x]) => (
              <option key={k} value={k}>
                {x.name[lang]}
              </option>
            ))}
          </select>
        </label>
        {text(lang)}
        <label>
          {t("category")}
          <select
            value={category.he}
            onChange={(e) =>
              change({ category: categories.get(e.target.value) ?? other })
            }
          >
            {[...categories.values()].map((x) => (
              <option key={x.he} value={x.he}>
                {x[lang]}
              </option>
            ))}
          </select>
        </label>
        {free && (
          <label>
            {t("quickOften")}
            <select
              value={weekly}
              onChange={(e) => change({ weekly: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? t("quickOnce") : n + " " + t("quickWeekly")}
                </option>
              ))}
              <option value={7}>{t("quickDaily")}</option>
            </select>
          </label>
        )}
        <details>
          <summary>{t("quickTranslation")}</summary>
          {text(second)}
        </details>
        {free && <p>{t("quickFree")}</p>}
        <button
          type="button"
          className="primary"
          disabled={!both(name).he || !both(evidence).he}
          onClick={publish}
        >
          {t("publish")}
        </button>
      </fieldset>
      {msg && <p role={msg === "quickDone" ? "status" : "alert"}>{t(msg)}</p>}
    </details>
  );
}
