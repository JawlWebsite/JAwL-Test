import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";
import type { Area } from "./shared";
import { namedCopy } from "../core/name";
import { tr } from "../i18n";

type Who = "members" | "threshold" | "founder";
/** One setting, exactly as rule_areas describes it. A new one needs no code here. */
type Field = { key: string; label: Copy; optional?: boolean } & (
  | { type: "switch" }
  | { type: "who" }
  | { type: "choice"; options: { value: string; label: Copy }[] }
  | { type: "number" | "whole"; min: number; max: number }
  | { type: "names" | "text"; max: number }
);
/** What every area has. The other settings are read by the area that acts on them. */
export type BaseRules = {
  enabled: boolean;
  minimum: number;
  categories: Copy[];
  guide?: Copy;
};
type Values = Record<string, any>;
type Saved = {
  version: number;
  data: Values;
  created_at: string;
  decision: string | null;
};
const people: Who[] = ["members", "threshold", "founder"];
const languages: Language[] = ["he", "en"];
const side = (l: Language) => ({
  lang: l,
  dir: l === "he" ? "rtl" : "ltr",
});
const languageName = (l: Language) => (l === "he" ? "עברית" : "English");

function useFields(t: Screen["t"], area: Area) {
  const [saved, set] = useState<Field[]>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let current = true;
    must(sb.from("rule_areas").select("fields").eq("area", area).single())
      .then((row) => current && set(row.fields))
      .catch(() => current && fail(true));
    return () => {
      current = false;
    };
  }, [area]);
  // The stored label of this switch still has the earlier name of the repository.
  const fields = saved?.map((x) => ({
    ...x,
    label:
      area === "reuse" && x.key === "enabled"
        ? { he: tr("he")("reuseOpen"), en: tr("en")("reuseOpen") }
        : namedCopy(t, x.label),
  }));
  return { fields, failed };
}

const byBalance = (fields: Field[], rules: Values) =>
  fields.some((f) => f.type === "who" && rules[f.key] === "threshold");
const complete = (copy?: Copy) => !!copy?.he.trim() && !!copy.en.trim();
function valid(field: Field, value: any): boolean {
  switch (field.type) {
    case "number":
    case "whole":
      return (
        (field.type === "number" || Number.isInteger(value)) &&
        value >= field.min &&
        value <= field.max
      );
    case "names":
      return (
        value.length > 0 &&
        value.every(complete) &&
        new Set(value.map((x: Copy) => JSON.stringify([x.he, x.en]))).size ===
          value.length
      );
    case "text":
      return value ? complete(value) : !!field.optional;
    default:
      return true;
  }
}

/** The current rules in words, for every member. */
export function RuleList({
  t,
  area,
  rules,
  propose,
}: Screen & { area: Area; rules: BaseRules; propose?: () => void }) {
  const lang = t("languageCode") as Language;
  const { fields } = useFields(t, area);
  const values: Values = rules;
  function words(field: Field) {
    const value = values[field.key];
    if (field.type === "switch") return t(value ? "rulesOn" : "rulesOff");
    if (field.type === "choice")
      return field.options.find((x) => x.value === value)?.label[lang];
    if (field.type === "who")
      return value === "threshold"
        ? `${t("whoBalance")} ${rules.minimum} ${t("pointsName")}`
        : t("who-" + value);
    return value;
  }
  return (
    <details className="forumRules">
      <summary>{t(area + "Rules")}</summary>
      {rules.guide && <p className="guide">{rules.guide[lang]}</p>}
      <dl className="dates">
        {fields
          ?.filter(
            (x) =>
              !["enabled", "minimum"].includes(x.key) &&
              !["names", "text"].includes(x.type),
          )
          .map((x) => (
            <div key={x.key}>
              <dt>{x.label[lang]}</dt>
              <dd>
                <bdi>{words(x)}</bdi>
              </dd>
            </div>
          ))}
      </dl>
      {propose && (
        <button type="button" onClick={propose}>
          {t("proposeRule")}
        </button>
      )}
    </details>
  );
}

function Input({
  t,
  field,
  value,
  change,
}: Screen & { field: Field; value: any; change: (value: any) => void }) {
  const lang = t("languageCode") as Language;
  const label = field.label[lang];
  switch (field.type) {
    case "switch":
      return (
        <label>
          <input
            type="checkbox"
            checked={value}
            onChange={() => change(!value)}
          />
          {label}
        </label>
      );
    case "who":
    case "choice": {
      const options =
        field.type === "who"
          ? people.map((x) => ({ value: x, name: t("who-" + x) }))
          : field.options.map((x) => ({ value: x.value, name: x.label[lang] }));
      return (
        <label>
          {label}
          <select value={value} onChange={(e) => change(e.target.value)}>
            {options.map((x) => (
              <option key={x.value} value={x.value}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      );
    }
    case "number":
    case "whole":
      return (
        <label>
          {label}
          <input
            type="number"
            min={field.min}
            max={field.max}
            step={field.type === "whole" ? 1 : "any"}
            value={Number.isFinite(value) ? value : ""}
            onChange={(e) => change(e.target.valueAsNumber)}
          />
        </label>
      );
    case "text":
      return (
        <fieldset>
          <legend>{label}</legend>
          {languages.map((l) => (
            <label key={l}>
              {languageName(l)}
              <textarea
                {...side(l)}
                maxLength={field.max}
                value={value?.[l] ?? ""}
                onChange={(e) => {
                  const next = {
                    ...(value ?? { he: "", en: "" }),
                    [l]: e.target.value,
                  };
                  change(next.he || next.en ? next : undefined);
                }}
              />
            </label>
          ))}
        </fieldset>
      );
    case "names": {
      const names: Copy[] = value;
      return (
        <fieldset>
          <legend>{label}</legend>
          {names.map((name, i) => (
            <div className="row" key={i}>
              {languages.map((l) => (
                <input
                  key={l}
                  {...side(l)}
                  aria-label={`${label} ${i + 1} · ${languageName(l)}`}
                  maxLength={60}
                  value={name[l]}
                  onChange={(e) =>
                    change(
                      names.map((x, n) =>
                        n === i ? { ...x, [l]: e.target.value } : x,
                      ),
                    )
                  }
                />
              ))}
              <button
                type="button"
                aria-label={`${t("remove")} · ${name[lang]}`}
                disabled={names.length === 1}
                onClick={() => change(names.filter((_, n) => n !== i))}
              >
                {t("remove")}
              </button>
            </div>
          ))}
          <button
            type="button"
            aria-label={`${t("rulesAdd")} · ${label}`}
            disabled={names.length >= field.max}
            onClick={() => change([...names, { he: "", en: "" }])}
          >
            {t("rulesAdd")}
          </button>
        </fieldset>
      );
    }
  }
}

export function RulesEditor({
  t,
  area,
  version,
  rules,
  saved,
}: Screen & {
  area: Area;
  version: number;
  rules: BaseRules;
  saved: () => void;
}) {
  const lang = t("languageCode") as Language;
  const { fields, failed: missing } = useFields(t, area);
  const [draft, edit] = useState<Values>(rules);
  const [decision, cite] = useState("");
  const [past, list] = useState<Saved[]>([]);
  const [passed, decisions] = useState<{ id: string; title: string }[]>([]);
  const [busy, working] = useState(false);
  const [failed, fail] = useState(false);
  const ok = !!fields?.every((x) => valid(x, draft[x.key]));
  const same = JSON.stringify(draft) === JSON.stringify(rules);
  useEffect(() => {
    Promise.all([
      must(
        sb
          .from("community_rules")
          .select("version,data,created_at,decision")
          .eq("community_id", C)
          .eq("area", area)
          .order("version", { ascending: false })
          .limit(20),
      ),
      must(
        sb
          .from("proposals")
          .select("id,title")
          .eq("community_id", C)
          .eq("passed", true)
          .order("submitted_at", { ascending: false })
          .limit(50),
      ),
    ])
      .then(([versions, proposals]) => {
        list(versions);
        decisions(proposals);
      })
      .catch(() => fail(true));
  }, [area, version]);
  async function publish() {
    if (!ok || same || busy || !confirm(t("confirmPublish"))) return;
    working(true);
    fail(false);
    try {
      await must(
        sb.rpc("set_rules", {
          c: C,
          kind: area,
          expected: version,
          rules: draft,
          decided: decision || null,
        }),
      );
      saved();
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <details className="forumSettings">
      <summary>
        {t(area + "Settings")} · v{version}
      </summary>
      <fieldset disabled={busy}>
        <p>{t("rulesFuture")}</p>
        {fields
          ?.filter((x) => x.key !== "minimum" || byBalance(fields, draft))
          .map((x) => (
            <Input
              key={x.key}
              t={t}
              field={x}
              value={draft[x.key]}
              change={(value) => {
                const { [x.key]: before, ...rest } = draft;
                // Keep the order, so an undone change counts as unchanged.
                edit(
                  value === undefined
                    ? rest
                    : before === undefined
                      ? { ...rest, [x.key]: value }
                      : { ...draft, [x.key]: value },
                );
              }}
            />
          ))}
        {fields && !ok && <p role="alert">{t("rulesInvalid")}</p>}
        {!!passed.length && (
          <label>
            {t("byDecision")}
            <select value={decision} onChange={(e) => cite(e.target.value)}>
              <option value="">{t("noDecision")}</option>
              {passed.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="primary"
          disabled={!ok || same}
          onClick={publish}
        >
          {t("publish")}
        </button>
        {past.length > 1 && (
          <details>
            <summary>{t("history")}</summary>
            {past
              .filter((x) => x.version !== version)
              .map((x) => (
                <p key={x.version}>
                  v{x.version} ·{" "}
                  {new Date(x.created_at).toLocaleString(
                    lang === "he" ? "he-IL" : "en-GB",
                    { dateStyle: "medium", timeStyle: "short" },
                  )}{" "}
                  <button type="button" onClick={() => edit(x.data)}>
                    {t("loadRules")}
                  </button>
                </p>
              ))}
          </details>
        )}
      </fieldset>
      {(failed || missing) && <p role="alert">{t("error")}</p>}
    </details>
  );
}
