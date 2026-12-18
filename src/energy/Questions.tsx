import type { Copy, Language, Screen } from "../core/types";

export type Question = {
  key: string;
  kind: "text" | "dropdown" | "checkbox";
  required: boolean;
  label: Copy;
  options?: Copy[];
};
export type Answers = Record<string, string | number | boolean>;
const empty = (): Copy => ({ he: "", en: "" });
const kinds = ["text", "checkbox", "dropdown"] as const;

export function QuestionEditor({
  t,
  questions,
  used,
  change,
}: Screen & {
  questions: Question[];
  used: string[];
  change: (questions: Question[], clear?: string) => void;
}) {
  const key = Array.from({ length: 8 }, (_, i) => "q" + (i + 1)).find(
    (k) => !used.includes(k) && !questions.some((q) => q.key === k),
  );
  function append(kind: Question["kind"]) {
    if (!key) return;
    const q: Question = { key, kind, label: empty(), required: false };
    if (kind === "dropdown") q.options = [empty(), empty()];
    change([...questions, q]);
  }
  function pair(title: string, value: Copy, set: (next: Copy) => void) {
    return (
      <fieldset>
        <legend>{title}</legend>
        {(["he", "en"] as const).map((l) => (
          <label key={l}>
            {l === "he" ? "עברית" : "English"}
            <input
              lang={l}
              dir={l === "he" ? "rtl" : "ltr"}
              maxLength={120}
              value={value[l]}
              onChange={(e) => set({ ...value, [l]: e.target.value })}
            />
          </label>
        ))}
      </fieldset>
    );
  }
  return (
    <section className="questions">
      <h3>{t("reportQuestions")}</h3>

      {questions.map((q, i) => {
        const patch = (values: Partial<Question>, clear = false) =>
          change(
            questions.map((x) => (x === q ? { ...q, ...values } : x)),
            clear ? q.key : undefined,
          );
        const choices = q.options ?? [];
        return (
          <fieldset key={q.key}>
            <legend>
              {t(q.kind)} · {i + 1}
            </legend>
            {pair(t("question"), q.label, (label) => patch({ label }))}
            <label>
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => patch({ required: e.target.checked })}
              />
              {t(q.kind === "checkbox" ? "mustCheck" : "required")}
            </label>
            {choices.map((opt, j) => (
              <div key={j}>
                {pair(t("option") + " " + (j + 1), opt, (value) =>
                  patch({
                    options: choices.map((x, n) => (n === j ? value : x)),
                  }),
                )}
                {choices.length > 2 && (
                  <button
                    onClick={() =>
                      patch(
                        { options: choices.filter((_, n) => j !== n) },
                        true,
                      )
                    }
                  >
                    {t("removeOption")} {j + 1}
                  </button>
                )}
              </div>
            ))}
            {q.kind === "dropdown" && (
              <button
                disabled={choices.length >= 8}
                onClick={() => patch({ options: [...choices, empty()] })}
              >
                {t("addOption")}
              </button>
            )}
            <button
              onClick={() => {
                if (confirm(t("removeQuestion")))
                  change(
                    questions.filter((x) => x !== q),
                    q.key,
                  );
              }}
            >
              {t("remove")}
            </button>
          </fieldset>
        );
      })}
      <div className="row">
        {kinds.map((kind) => (
          <button key={kind} disabled={!key} onClick={() => append(kind)}>
            {t("add_" + kind)}
          </button>
        ))}
      </div>
    </section>
  );
}

export function missingAnswer(
  questions: Question[] | undefined,
  values: Answers,
) {
  return (
    questions?.some(
      (q) =>
        q.required &&
        (q.kind === "checkbox"
          ? values[q.key] !== true
          : !String(values[q.key] ?? "").trim()),
    ) ?? false
  );
}

type Props = Screen & { questions?: Question[]; values: Answers };
export function Questions({
  t,
  questions,
  values,
  change,
  example,
}: Props & { example?: boolean; change?: (next: Answers) => void }) {
  if (!questions?.length) return null;
  const lang = t("languageCode") as Language;
  return (
    <fieldset className="questions">
      <legend>{t("reportQuestions")}</legend>
      {change && <p>{t(example ? "sampleNotice" : "privateAnswers")}</p>}
      {questions.map((q) => {
        const value = values[q.key];
        function update(v: string | boolean) {
          const next = { ...values };
          if (v === "") delete next[q.key];
          else next[q.key] = v;
          change?.(next);
        }
        if (!change) {
          const display =
            value === undefined
              ? t("unset")
              : q.kind === "checkbox"
                ? t(value ? "checked" : "unchecked")
                : q.kind === "dropdown"
                  ? q.options?.[Number(value)]?.[lang]
                  : String(value);
          return (
            <p key={q.key}>
              {q.label[lang]} · <bdi>{display}</bdi>
            </p>
          );
        }
        return (
          <label key={q.key}>
            {q.label[lang]}
            {q.required ? " *" : ""}
            {q.kind === "text" ? (
              <textarea
                required={q.required}
                maxLength={500}
                value={String(value ?? "")}
                onChange={(e) => update(e.target.value)}
              />
            ) : q.kind === "checkbox" ? (
              <input
                required={q.required}
                type="checkbox"
                checked={value === true}
                onChange={(e) => update(e.target.checked)}
              />
            ) : (
              <select
                required={q.required}
                value={String(value ?? "")}
                onChange={(e) => update(e.target.value)}
              >
                <option value="">{t("chooseAnswer")}</option>
                {q.options?.map((opt, i) => (
                  <option key={i} value={i}>
                    {opt[lang]}
                  </option>
                ))}
              </select>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}
