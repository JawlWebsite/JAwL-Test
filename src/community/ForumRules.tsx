import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";

type Who = "members" | "threshold" | "founder";
export type Rules = {
  enabled: boolean;
  start: Who;
  reply: Who;
  minimum: number;
  review: "none" | "topics" | "all";
  topics: number;
  replies: number;
  categories: Copy[];
  guide?: Copy;
};
type Saved = {
  version: number;
  data: Rules;
  created_at: string;
  decision: string | null;
};
const people: Who[] = ["members", "threshold", "founder"];
const languages: Language[] = ["he", "en"];

const who = (t: Screen["t"], rules: Rules, key: Who) =>
  key === "threshold"
    ? `${t("forumThreshold")} ${rules.minimum} JAwL`
    : t("forum-" + key);

/** The current rules in words, for every member. */
export function RuleList({
  t,
  rules,
  propose,
}: Screen & { rules: Rules; propose?: () => void }) {
  const lang = t("languageCode") as Language;
  return (
    <details className="forumRules">
      <summary>{t("forumRules")}</summary>
      {rules.guide && <p className="guide">{rules.guide[lang]}</p>}
      <dl className="dates">
        {(
          [
            ["forumStart", who(t, rules, rules.start)],
            ["forumReplyRule", who(t, rules, rules.reply)],
            ["forumReview", t("review-" + rules.review)],
            ["forumTopicsDaily", rules.topics],
            ["forumRepliesDaily", rules.replies],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt>{t(label)}</dt>
            <dd>
              <bdi>{value}</bdi>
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

export function RulesEditor({
  t,
  version,
  rules,
  saved,
}: Screen & { version: number; rules: Rules; saved: () => void }) {
  const lang = t("languageCode") as Language;
  const [draft, edit] = useState(rules);
  const [decision, cite] = useState("");
  const [past, list] = useState<Saved[]>([]);
  const [passed, decisions] = useState<{ id: string; title: string }[]>([]);
  const [busy, working] = useState(false);
  const [failed, fail] = useState(false);
  const change = (patch: Partial<Rules>) => edit({ ...draft, ...patch });
  const names = draft.categories;
  const complete = (copy: Copy) => !!copy.he.trim() && !!copy.en.trim();
  const whole = (n: number) => Number.isInteger(n) && n >= 1 && n <= 1000;
  const valid =
    whole(draft.topics) &&
    whole(draft.replies) &&
    draft.minimum >= 0 &&
    names.length > 0 &&
    names.every(complete) &&
    new Set(names.map((x) => JSON.stringify([x.he, x.en]))).size ===
      names.length &&
    (!draft.guide || complete(draft.guide));
  const same = JSON.stringify(draft) === JSON.stringify(rules);
  useEffect(() => {
    Promise.all([
      must(
        sb
          .from("community_rules")
          .select("version,data,created_at,decision")
          .eq("community_id", C)
          .eq("area", "forum")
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
  }, [version]);
  async function publish() {
    if (!valid || same || busy || !confirm(t("confirmPublish"))) return;
    working(true);
    fail(false);
    try {
      await must(
        sb.rpc("set_rules", {
          c: C,
          kind: "forum",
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
        {t("forumSettings")} · v{version}
      </summary>
      <fieldset disabled={busy}>
        <p>{t("forumFuture")}</p>
        <label>
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={() => change({ enabled: !draft.enabled })}
          />
          {t("forumEnabled")}
        </label>
        {(["start", "reply"] as const).map((key) => (
          <label key={key}>
            {t(key === "start" ? "forumStart" : "forumReplyRule")}
            <select
              value={draft[key]}
              onChange={(e) => change({ [key]: e.target.value as Who })}
            >
              {people.map((x) => (
                <option key={x} value={x}>
                  {t("forum-" + x)}
                </option>
              ))}
            </select>
          </label>
        ))}
        {[draft.start, draft.reply].includes("threshold") && (
          <label>
            {t("forumMinimum")}
            <input
              type="number"
              min={0}
              step="any"
              value={Number.isFinite(draft.minimum) ? draft.minimum : ""}
              onChange={(e) => change({ minimum: e.target.valueAsNumber })}
            />
          </label>
        )}
        <label>
          {t("forumReview")}
          <select
            value={draft.review}
            onChange={(e) =>
              change({ review: e.target.value as Rules["review"] })
            }
          >
            {(["none", "topics", "all"] as const).map((x) => (
              <option key={x} value={x}>
                {t("review-" + x)}
              </option>
            ))}
          </select>
        </label>
        {(["topics", "replies"] as const).map((key) => (
          <label key={key}>
            {t(key === "topics" ? "forumTopicsDaily" : "forumRepliesDaily")}
            <input
              type="number"
              min={1}
              max={1000}
              step={1}
              value={Number.isFinite(draft[key]) ? draft[key] : ""}
              onChange={(e) => change({ [key]: e.target.valueAsNumber })}
            />
          </label>
        ))}
        <fieldset>
          <legend>{t("forumCategories")}</legend>
          {names.map((name, i) => (
            <div className="row" key={i}>
              {languages.map((l) => (
                <input
                  key={l}
                  aria-label={`${t("category")} ${i + 1} · ${l === "he" ? "עברית" : "English"}`}
                  lang={l}
                  dir={l === "he" ? "rtl" : "ltr"}
                  maxLength={60}
                  value={name[l]}
                  onChange={(e) =>
                    change({
                      categories: names.map((x, n) =>
                        n === i ? { ...x, [l]: e.target.value } : x,
                      ),
                    })
                  }
                />
              ))}
              <button
                type="button"
                aria-label={`${t("remove")} · ${name[lang]}`}
                disabled={names.length === 1}
                onClick={() =>
                  change({ categories: names.filter((_, n) => n !== i) })
                }
              >
                {t("remove")}
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={names.length >= 20}
            onClick={() =>
              change({ categories: [...names, { he: "", en: "" }] })
            }
          >
            {t("forumAddCategory")}
          </button>
        </fieldset>
        <fieldset>
          <legend>{t("forumGuide")}</legend>
          {languages.map((l) => (
            <label key={l}>
              {l === "he" ? "עברית" : "English"}
              <textarea
                lang={l}
                dir={l === "he" ? "rtl" : "ltr"}
                maxLength={1000}
                value={draft.guide?.[l] ?? ""}
                onChange={(e) => {
                  const guide = {
                    ...(draft.guide ?? { he: "", en: "" }),
                    [l]: e.target.value,
                  };
                  const { guide: _, ...rest } = draft;
                  edit(guide.he || guide.en ? { ...rest, guide } : rest);
                }}
              />
            </label>
          ))}
        </fieldset>
        {!valid && <p role="alert">{t("forumInvalid")}</p>}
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
          disabled={!valid || same}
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
      {failed && <p role="alert">{t("error")}</p>}
    </details>
  );
}
