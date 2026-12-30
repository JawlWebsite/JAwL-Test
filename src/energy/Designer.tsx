import { CatalogRewards } from "./CatalogRewards";
import { Promotion, type Origin } from "./Promotion";
import { Limits, limitNotes, withLimit, type RewardLimits } from "./RewardLimits";
import { SourceEditor, SourceList, type Sources } from "./Sources";
import {
  photoOptions,
  type PhotoCheck,
  GuideEditor,
  Guidance,
  type Guide,
} from "./Guide";
import {
  Questions,
  QuestionEditor,
  missingAnswer,
  type Answers,
  type Question,
} from "./Questions";
import firstActions from "./catalog.json";
import templates from "./templates.json";
import { Credit, type Person } from "../founder/Credit";
import { Amounts, Evidence, reportSharing } from "./Reports";
import { figure } from "../core/number";
import { useEffect, useRef, useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";

import {
  describe,
  operators,
  comparisons,
  type Comparison,
  type Op,
  type Expression,
} from "./expression";
type Field = {
  key: string;
  label: Copy;
  unit: string;
  entryUnit?: { label: Copy; factor: number };
  integer: boolean;
  min: number;
  max: number;
};
type Definition = Sources &
  RewardLimits & {
    name: Copy;
    fields: Field[];
    defaults?: Record<string, number>;
    questions?: Question[];
    guide?: Guide;
    photoChecks?: PhotoCheck[];
    formula: Expression;
    rounding?: "nearest" | "down";
    rate: number;
    cap: number;
    boundary: string;
    active: boolean;
    assumptions: string;
  };
export type Action = {
  action_id: string;
  version: number;
  definition: Definition;
  sample: Answers;
  published: boolean;
};
type Quote = { joules: string; points: string; boundary: string };
const locales: Language[] = ["he", "en"];
const blankField = (key: string): Field => ({
  key,
  label: { en: "", he: "" },
  unit: "count",
  integer: true,
  min: 1,
  max: 10,
});
const newAction = (): Action => ({
  action_id: crypto.randomUUID(),
  version: 0,
  published: false,
  sample: { x1: 1 },
  definition: {
    name: { en: "", he: "" },
    fields: [blankField("x1")],
    formula: ["*", "x1", 1],
    rate: 1000,
    cap: 10000,
    boundary: "electricity",
    active: true,
    assumptions: "",
  },
});

type Template = Partial<Omit<Definition, "formula">> & {
  formula: unknown;
  sample: Answers;
};
const starters = { ...templates, ...firstActions } as Record<string, Template>;
const suggested = (action: Action): Action => ({
  ...action,
  definition: withLimit(action.definition),
});
export function fromTemplate(key: string): Action {
  const base = newAction();
  const { sample, formula, ...definition } = structuredClone(starters[key]);
  return {
    ...base,
    sample: { ...sample },
    definition: {
      ...base.definition,
      ...definition,
      formula: formula as Expression,
    },
  };
}

type FormulaProps = Screen & {
  value: Expression;
  fields: Pick<Field, "key" | "label" | "unit">[];
  change: (expr: Expression) => void;
  level?: number;
};
function Formula({ t, value, fields, change, level = 0 }: FormulaProps) {
  const lang = t("languageCode") as Language;
  const kind = Array.isArray(value)
    ? value[0]
    : typeof value === "number"
      ? "number"
      : value;
  return (
    <fieldset className="formula">
      <select
        aria-label={t("expression")}
        value={kind}
        onChange={(e) => {
          const k = e.target.value;
          if (k === "number") change(1);
          else if (Object.hasOwn(comparisons, k)) {
            const op = k as Comparison;
            if (Array.isArray(value) && value.length === 5)
              change([op, value[1], value[2], value[3], value[4]]);
            else change([op, fields[0]?.key ?? 1, 1, value, 0]);
          } else if (operators.includes(k as Op))
            change([
              k as Op,
              Array.isArray(value) ? value[1] : value,
              Array.isArray(value) ? value[2] : 1,
            ]);
          else change(k);
        }}
      >
        <option value="number">{t("constant")}</option>
        {fields.map((f) => (
          <option key={f.key} value={f.key}>
            {f.label[lang] || f.key} ({f.unit})
          </option>
        ))}
        {level < 10 &&
          operators.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        {level < 10 &&
          Object.keys(comparisons).map((op) => (
            <option key={op} value={op}>
              {t(op)}
            </option>
          ))}
      </select>
      {typeof value === "number" && (
        <input
          aria-label={t("constant")}
          type="number"
          step="any"
          value={value}
          onChange={(e) => change(+e.target.value)}
        />
      )}
      {Array.isArray(value) && value.length === 5 && (
        <div className="condition">
          <p>{t("conditionalHint")}</p>
          {([1, 2, 3, 4] as const).map((index) => (
            <fieldset key={index}>
              <legend>
                {t(
                  [
                    "",
                    "comparisonValue",
                    "comparisonLimit",
                    "conditionYes",
                    "conditionNo",
                  ][index],
                )}
              </legend>
              <Formula
                level={level + 1}
                t={t}
                fields={fields}
                value={value[index]}
                change={(node) => {
                  const updated: typeof value = [...value];
                  updated[index] = node;
                  change(updated);
                }}
              />
            </fieldset>
          ))}
        </div>
      )}
      {Array.isArray(value) && value.length === 3 && (
        <>
          <Formula
            level={level + 1}
            t={t}
            value={value[1]}
            fields={fields}
            change={(left) => change([value[0], left, value[2]])}
          />
          <strong>{value[0]}</strong>
          <Formula
            level={level + 1}
            t={t}
            value={value[2]}
            fields={fields}
            change={(right) => change([value[0], value[1], right])}
          />
        </>
      )}
    </fieldset>
  );
}

// Only canonical numbers cross the RPC boundary. A display switch alone
// never re-converts a stored number or changes an existing estimate.
const units: Record<string, Record<string, number>> = {
  h: { h: 3600, min: 60, s: 1 },
  min: { min: 60, h: 3600, s: 1 },
  km: { km: 1000, m: 1 },
  kWh: { kWh: 3600000, Wh: 3600, J: 1 },
  J: { J: 1, kWh: 3600000, Wh: 3600 },
  W: { W: 1, kW: 1000 },
};

export function Quantity({
  t,
  field,
  values,
  change,
}: Screen & { field: Field; values: Answers; change: (v: Answers) => void }) {
  const { key, unit, label, min, max, integer } = field;
  const name = label[t("languageCode") as Language] || key;
  const [entry, setEntry] = useState(unit);
  const [typed, setTyped] = useState<string>();
  const extra = field.entryUnit;
  const alternate = extra?.label[t("languageCode") as Language];
  const choices = units[unit] ?? { [unit]: 1 };
  const scale =
    entry === "custom" && extra
      ? 1 / extra.factor
      : choices[unit] / choices[entry];
  const canonical = values[key];
  const display = (n: number) => Number((n * scale).toPrecision(15));
  // A plain number of things needs no unit beside its name.
  const shown = entry === "custom" ? alternate : entry === "count" ? "" : entry;
  return (
    <div>
      <label>
        {name}
        {shown && " · " + shown}
        <input
          type="number"
          required
          min={display(integer ? Math.ceil(min) : min)}
          max={display(max)}
          step={integer ? scale : "any"}
          value={
            typed ??
            (typeof canonical === "number"
              ? entry === unit
                ? canonical
                : display(canonical)
              : "")
          }
          onChange={(e) => {
            const v = { ...values };
            const { value, valueAsNumber } = e.target;
            setTyped(value);
            if (value === "") delete v[key];
            else
              v[key] =
                entry === unit
                  ? valueAsNumber
                  : Number((valueAsNumber / scale).toPrecision(15));
            change(v);
          }}
        />
      </label>
      <small>
        {t("fieldRange")} ·{" "}
        <bdi>
          {[
            figure(display(integer ? Math.ceil(min) : min)) +
              "–" +
              figure(display(max)),
            shown,
          ]
            .filter(Boolean)
            .join(" ")}
        </bdi>
        {integer && <> · {t("whole")}</>}
      </small>
      {(units[unit] || extra) && (
        <details className="entry-unit">
          <summary>
            {t("entryUnit")} · {entry === "custom" ? alternate : entry}
          </summary>
          <label>
            {t("entryUnit")} · {name}
            <select
              value={entry}
              onChange={(e) => {
                setTyped(undefined);
                setEntry(e.target.value);
              }}
            >
              {Object.keys(choices).map((u) => (
                <option key={u}>{u}</option>
              ))}
              {extra && alternate && extra.factor > 0 && (
                <option value="custom">{alternate}</option>
              )}
            </select>
          </label>
          {entry !== unit && (
            <small>
              {t("formulaInput")} ·{" "}
              <bdi dir="ltr">
                {canonical ?? "—"} {unit}
              </bdi>
              {integer && <> · {t("whole")}</>}
            </small>
          )}
        </details>
      )}
    </div>
  );
}

export function Inputs({
  t,
  action,
  values,
  change,
  example,
}: Screen & {
  example?: boolean;
  action: Action;
  values: Answers;
  change: (v: Answers) => void;
}) {
  return (
    <>
      {action.definition.fields.map((f) => (
        <Quantity
          key={JSON.stringify([
            action.action_id,
            action.version,
            f.key,
            f.unit,
            f.entryUnit,
          ])}
          t={t}
          field={f}
          values={values}
          change={change}
        />
      ))}
      <Questions
        t={t}
        example={example}
        questions={action.definition.questions}
        values={values}
        change={change}
      />
    </>
  );
}
function QuoteResult({ t, quote }: Screen & { quote: Quote }) {
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    result.current?.scrollIntoView({ block: "nearest" });
  }, [quote]);
  return (
    <div ref={result} className="card quote" role="status">
      <strong>{t("quoteResult")}</strong>
      <Amounts t={t} joules={quote.joules} points={quote.points} />
    </div>
  );
}

export function quoteError(e: unknown) {
  const reason = String(
    (e as { message?: string })?.message ?? "",
  ).toLowerCase();
  switch (reason) {
    case "invalid field or input":
      return "quoteInputs";
    case "invalid action definition":
      return "quoteNames";
    case "action changed. reload the catalog.":
    case "reload definition":
    case "definition changed":
      return "quoteVersion";
    case "invalid action reward limits":
      return "quoteLimits";
    case "energy savings must be nonnegative":
      return "quoteNegative";
    case "incompatible formula units":
      return "unitsMismatch";
    case "formula must yield joules":
      return "needsJoules";
    default:
      return "formulaError";
  }
}

export async function catalog(publishedOnly: boolean) {
  let query = sb
    .from("action_versions")
    .select("action_id,definition,published,sample,version")
    .eq("community_id", C);
  if (publishedOnly) query = query.eq("published", true);
  const rows: Action[] = await must(
    query.order("version", { ascending: false }),
  );
  const latest = new Map<string, Action>();
  for (const row of rows)
    if (!latest.has(row.action_id)) latest.set(row.action_id, row);
  return Array.from(latest.values())
    .filter((x) => !publishedOnly || x.definition.active)
    .sort(
      (a, b) =>
        (a.definition.guide?.position ?? 0) -
          (b.definition.guide?.position ?? 0) ||
        a.action_id.localeCompare(b.action_id),
    );
}
// Compare decimal strings without losing precision above Number.MAX_SAFE_INTEGER.
function decimal(value: string) {
  return String(value)
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
}

export function Designer({ t }: Screen) {
  const lang = t("languageCode") as Language;
  const [origin, link] = useState<Origin>();
  const [actions, list] = useState<Action[]>([]);
  const [action, edit] = useState<Action>(() => suggested(newAction()));
  const [quote, show] = useState<Quote | null>(null);
  const [error, fail] = useState(false);
  const [unitIssue, explain] = useState("");
  const [busy, working] = useState(false);
  const [guided, setGuided] = useState(false);
  const [step, setStep] = useState(0);
  const steps = [
    "actionStepBasics",
    "actionStepCalculation",
    "actionStepPublish",
  ];

  const d = action.definition;
  const notes = quote ? limitNotes(t, d, quote.points) : [];
  const change = (patch: Partial<Definition>) => {
    edit({ ...action, definition: { ...d, ...patch } });
    show(null);
  };
  const field = (key: string, patch: Partial<Field>) =>
    change({
      fields: d.fields.map((f) => (f.key === key ? { ...f, ...patch } : f)),
    });
  useEffect(() => {
    const load = () =>
      catalog(false)
        .then(list)
        .catch(() => fail(true));
    void load();
    window.addEventListener("catalog-change", load);
    return () => window.removeEventListener("catalog-change", load);
  }, []);
  async function run(publish?: boolean) {
    const warnings = notes.filter((x) => x.low).map((x) => x.text);
    if (publish && !confirm([t("confirmPublish"), ...warnings].join("\n\n")))
      return;
    working(true);
    fail(false);
    explain("");
    try {
      const args = { c: C, d, inputs: action.sample };
      if (publish === undefined)
        show(await must(sb.rpc("preview_action", args)));
      else {
        const version = await must(
          origin
            ? sb.rpc("promote_discovery", {
                ...args,
                a: action.action_id,
                event_id: origin.discovery,
              })
            : sb.rpc("save_action", {
                ...args,
                a: action.action_id,
                expected_version: action.version,
                publish,
              }),
        );
        link(undefined);
        edit({ ...action, version, published: publish });
        show(null);
        window.dispatchEvent(new Event("catalog-change"));
      }
    } catch (e) {
      show(null);
      explain(quoteError(e));
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <details className="designer">
      <summary>{t("designer")}</summary>
      <fieldset disabled={busy}>
        <label className="action-guide-toggle">
          <input
            type="checkbox"
            checked={guided}
            onChange={(e) => {
              setGuided(e.target.checked);
              setStep(0);
            }}
          />
          {t("guidedAction")}
        </label>
        {guided && (
          <div
            className="row action-steps"
            role="group"
            aria-label={t("guidedAction")}
          >
            {steps.map((key, index) => (
              <button
                key={key}
                type="button"
                aria-current={step === index ? "step" : undefined}
                onClick={() => setStep(index)}
              >
                {t(key)}
              </button>
            ))}
          </div>
        )}
        <section hidden={guided && step !== 0} aria-label={t(steps[0])}>
          <select
            disabled={!!origin}
            aria-label={t("action")}
            value={action.version ? action.action_id : ""}
            onChange={(e) => {
              edit(
                suggested(
                  actions.find((x) => x.action_id === e.target.value) ??
                    newAction(),
                ),
              );
              show(null);
              fail(false);
            }}
          >
            <option value="">{t("newAction")}</option>
            {actions.map((x) => (
              <option value={x.action_id} key={x.action_id}>
                {x.definition.name[lang]} · v{x.version} ·{" "}
                {t(x.published ? "published" : "draft")}
              </option>
            ))}
          </select>
          {!!action.version && (
            <button
              type="button"
              onClick={() => {
                if (!confirm(t("reuseConfirm"))) return;
                const copy = structuredClone(action);
                copy.definition.name = { he: "", en: "" };
                copy.definition.active = false;
                edit({
                  ...copy,
                  action_id: crypto.randomUUID(),
                  version: 0,
                  published: false,
                });
                show(null);
                fail(false);
              }}
            >
              {t("reuseAction")}
            </button>
          )}
          <label>
            {t("startTemplate")}
            <select
              disabled={!!origin}
              value=""
              onChange={(e) => {
                const key = e.target.value;
                if (!key || !confirm(t("templateConfirm"))) return;
                edit(suggested(fromTemplate(key)));
                show(null);
                fail(false);
              }}
            >
              <option value="" disabled>
                {t("templateChoice")}
              </option>
              <optgroup label={t("firstActions")}>
                {Object.entries(firstActions).map(([k, { name }]) => (
                  <option key={k} value={k}>
                    {name[lang]}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("calculationTemplates")}>
                {Object.keys(templates).map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          {!action.version && (
            <Promotion
              t={t}
              origin={origin}
              choose={(row) => {
                link(row);
                show(null);
                fail(false);
                if (row) change({ active: false, boundary: row.boundary });
              }}
            />
          )}
          <p>{t("provisional")}</p>
          {locales.map((l) => (
            <label key={l}>
              {t("action")} · {l}
              <input
                dir={l === "he" ? "rtl" : "ltr"}
                value={d.name[l]}
                onChange={(e) =>
                  change({ name: { ...d.name, [l]: e.target.value } })
                }
              />
            </label>
          ))}
          <GuideEditor
            t={t}
            guide={d.guide}
            change={(guide) => change({ guide })}
          />
          <fieldset>
            <legend>{t("photoRules")}</legend>
            <p>{t("evidenceRule")}</p>
            {photoOptions.map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={d.photoChecks?.includes(key) ?? false}
                  onChange={(e) => {
                    const checks = d.photoChecks ?? [];
                    change({
                      photoChecks: e.target.checked
                        ? [...checks, key]
                        : checks.filter((x) => x !== key),
                    });
                  }}
                />
                {t(key)}
              </label>
            ))}
          </fieldset>
          <label>
            {t("assumptions")}
            <textarea
              maxLength={1000}
              value={d.assumptions}
              onChange={(e) => change({ assumptions: e.target.value })}
            />
          </label>
          <label>
            {t("boundary")}
            <select
              disabled={!!origin}
              value={d.boundary}
              onChange={(e) => change({ boundary: e.target.value })}
            >
              {["electricity", "thermal", "transport"].map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section hidden={guided && step !== 1} aria-label={t(steps[1])}>
          {d.fields.map((f) => (
            <fieldset key={f.key}>
              <legend>{f.key}</legend>
              {locales.map((l) => (
                <label key={l}>
                  {t("fieldName")} · {l}
                  <input
                    dir={l === "he" ? "rtl" : "ltr"}
                    value={f.label[l]}
                    onChange={(e) =>
                      field(f.key, {
                        label: { ...f.label, [l]: e.target.value },
                      })
                    }
                  />
                </label>
              ))}
              <label>
                {t("unit")}
                <select
                  value={f.unit}
                  onChange={(e) =>
                    field(f.key, {
                      unit: e.target.value,
                      entryUnit: f.entryUnit
                        ? { ...f.entryUnit, factor: 0 }
                        : undefined,
                    })
                  }
                >
                  {[
                    "count",
                    "km",
                    "min",
                    "h",
                    "kWh",
                    "W",
                    "J",
                    "bulb_h",
                    "device_h",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={!!f.entryUnit}
                  onChange={(e) =>
                    field(f.key, {
                      entryUnit: e.target.checked
                        ? { label: { he: "", en: "" }, factor: 1 }
                        : undefined,
                    })
                  }
                />
                {t("customEntry")}
              </label>
              {f.entryUnit && (
                <fieldset>
                  <legend>{t("customEntry")}</legend>
                  {locales.map((l) => (
                    <label key={l}>
                      {t("entryName")} · {l}
                      <input
                        dir={l === "he" ? "rtl" : "ltr"}
                        maxLength={40}
                        value={f.entryUnit?.label[l]}
                        onChange={(e) => {
                          if (f.entryUnit)
                            field(f.key, {
                              entryUnit: {
                                ...f.entryUnit,
                                label: {
                                  ...f.entryUnit.label,
                                  [l]: e.target.value,
                                },
                              },
                            });
                        }}
                      />
                    </label>
                  ))}
                  <label>
                    {t("unitFactor")} · {f.unit}
                    <input
                      type="number"
                      step="any"
                      min="0.000000001"
                      max="1000000000"
                      value={f.entryUnit.factor || ""}
                      onChange={(e) => {
                        if (f.entryUnit)
                          field(f.key, {
                            entryUnit: {
                              ...f.entryUnit,
                              factor: Number(e.target.value),
                            },
                          });
                      }}
                    />
                  </label>
                  <p>
                    1 {f.entryUnit.label[lang]} = {f.entryUnit.factor} {f.unit}
                  </p>
                </fieldset>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={f.integer}
                  onChange={() => field(f.key, { integer: !f.integer })}
                />{" "}
                {t("whole")}
              </label>
              <div className="row">
                {(["min", "max"] as const).map((k) => (
                  <label key={k}>
                    {t(k)}
                    <input
                      type="number"
                      value={f[k]}
                      onChange={(e) => field(f.key, { [k]: +e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <label>
                {t("numericDefault")}
                <input
                  type="number"
                  min={f.min}
                  max={f.max}
                  step={f.integer ? 1 : "any"}
                  value={d.defaults?.[f.key] ?? ""}
                  onChange={(e) => {
                    const defaults = { ...d.defaults };
                    if (e.target.value === "") delete defaults[f.key];
                    else defaults[f.key] = e.target.valueAsNumber;
                    change({ defaults });
                  }}
                />
              </label>
            </fieldset>
          ))}
          <button
            disabled={d.fields.length >= 12}
            onClick={() => {
              const key = "x" + (d.fields.length + 1);
              edit({
                ...action,
                definition: { ...d, fields: [...d.fields, blankField(key)] },
                sample: { ...action.sample, [key]: 1 },
              });
              show(null);
            }}
          >
            {t("addField")}
          </button>
          <QuestionEditor
            t={t}
            questions={d.questions ?? []}
            used={d.fields.map((f) => f.key)}
            change={(questions, clear) => {
              const sample = { ...action.sample };
              if (clear) delete sample[clear];
              edit({ ...action, sample, definition: { ...d, questions } });
              show(null);
            }}
          />
          <SourceEditor
            required={!!origin}
            t={t}
            data={d}
            formula={d.formula}
            change={change}
          />
          <h3>{t("expression")}</h3>
          <p>{t("unitReview")}</p>
          <p>{t("unitReminder")}</p>
          <p className="card formulaSummary" dir="ltr">
            {describe(
              d.formula,
              [...d.fields, ...(d.coefficients ?? [])],
              lang,
            )}
          </p>
          <Formula
            t={t}
            value={d.formula}
            fields={[...d.fields, ...(d.coefficients ?? [])]}
            change={(formula) => change({ formula })}
          />
        </section>
        <section hidden={guided && step !== 2} aria-label={t(steps[2])}>
          <CatalogRewards t={t} apply={change} />
          {d.rewardPolicy && (
            <button
              type="button"
              onClick={() => change({ rewardPolicy: undefined })}
            >
              {t("unlinkPolicy")} · v{d.rewardPolicy}
            </button>
          )}
          <fieldset disabled={!!d.rewardPolicy}>
            <legend>{t("actionTerms")}</legend>
            <label>
              {t("rounding")}
              <select
                value={d.rounding ?? "nearest"}
                onChange={(e) =>
                  change({
                    rounding: e.target.value === "down" ? "down" : "nearest",
                  })
                }
              >
                <option value="nearest">{t("nearestPoint")}</option>
                <option value="down">{t("floorPoint")}</option>
              </select>
            </label>
            <label>
              {t("cap")}
              <input
                type="number"
                value={d.cap}
                onChange={(e) => change({ cap: +e.target.value })}
              />
            </label>
            <Limits data={d} t={t} change={change} />
          </fieldset>
          <label>
            <input
              type="checkbox"
              disabled={!!origin}
              checked={d.active}
              onChange={() => change({ active: !d.active })}
            />{" "}
            {t("enabled")}
          </label>
          <h3>{t("sample")}</h3>
          <Inputs
            t={t}
            action={action}
            example
            values={action.sample}
            change={(sample) => {
              edit({ ...action, sample });
              show(null);
            }}
          />
          <button
            disabled={missingAnswer(d.questions, action.sample)}
            onClick={() => run()}
          >
            {t("estimate")}
          </button>
          {busy && <p role="status">{t("calculating")}</p>}
          {missingAnswer(d.questions, action.sample) && (
            <p>{t("answerFirst")}</p>
          )}
          {error && <p role="alert">{t(unitIssue || "formulaError")}</p>}
          {quote && <QuoteResult t={t} quote={quote} />}
          {notes.map(({ low, text }) => (
            <p key={text} role={low ? "alert" : undefined}>
              {text}
            </p>
          ))}
          <div className="row">
            <button
              disabled={
                missingAnswer(d.questions, action.sample) ||
                (!!origin &&
                  (!d.references?.trim() ||
                    !quote ||
                    decimal(quote.joules) !== decimal(origin.joules)))
              }
              onClick={() => run(false)}
            >
              {t("saveDraft")}
            </button>
            <button
              className="primary"
              disabled={!quote || !!origin}
              onClick={() => run(true)}
            >
              {t("publish")}
            </button>
          </div>
        </section>
        {guided && (
          <div className="row action-steps">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
            >
              {t("actionBack")}
            </button>
            <button
              type="button"
              disabled={step === steps.length - 1}
              onClick={() => setStep(step + 1)}
            >
              {t("actionNext")}
            </button>
          </div>
        )}
      </fieldset>
      {action.version > 0 && (
        <p aria-live="polite">
          {t(action.published ? "published" : "draft")} · v{action.version}
        </p>
      )}
    </details>
  );
}

/** How the estimate is made, for whoever wants to check it. */
function Calculation({ t, d }: Screen & { d: Definition }) {
  const lang = t("languageCode") as Language;
  return (
    <details className="calculation">
      <summary>{t("calculationDetails")}</summary>
      <p>{d.assumptions}</p>
      <SourceList t={t} data={d} />
      <p>
        {t("cap")} · {figure(d.cap)} ·{" "}
        {t(d.rounding === "down" ? "floorPoint" : "nearestPoint")}
      </p>
      <Limits data={d} t={t} />
      <p className="formulaSummary">
        {t("expression")}
        <br />
        <bdi dir="ltr">
          {describe(d.formula, [...d.fields, ...(d.coefficients ?? [])], lang)}
        </bdi>
      </p>
    </details>
  );
}

export function Estimates({
  t,
  primary = false,
  credit,
}: Screen & {
  primary?: boolean;
  /** The Founder credits one of these members instead of reporting. */
  credit?: Person[];
}) {
  const lang = t("languageCode") as Language;
  const [category, filter] = useState("");
  const categoryId = (guide?: Guide) =>
    guide?.category
      ? JSON.stringify([guide.category.he, guide.category.en])
      : "";

  const [actions, list] = useState<Action[]>([]);
  const [id, choose] = useState("");
  const [values, change] = useState<Answers>({});
  const [quote, show] = useState<Quote | null>(null);
  const [error, fail] = useState("");
  const [sharing, share] = useState(reportSharing);
  const [round, next] = useState(0);
  // Another action keeps an opt-out but asks again about guests.
  const withoutGuests = () => share((s) => ({ ...s, guests: false }));
  const [busy, working] = useState(false);
  useEffect(() => {
    const load = () =>
      catalog(true)
        .then((rows) => {
          list(rows);
          choose("");
          filter("");
          change({});
          show(null);
        })
        .catch(() => fail("error"));
    load();
    window.addEventListener("catalog-change", load);
    return () => window.removeEventListener("catalog-change", load);
  }, []);
  const categories = new Map<string, string>();
  for (const {
    definition: { guide },
  } of actions)
    if (guide?.category)
      categories.set(categoryId(guide), guide.category[lang]);
  const visible = category
    ? actions.filter((x) => categoryId(x.definition.guide) === category)
    : actions;
  const action = visible.find((x) => x.action_id === id);
  if (!actions.length) return error ? <p role="alert">{t("error")}</p> : null;
  return (
    <details
      className={credit ? "credit-member" : "catalog-estimate"}
      open={primary}
    >
      <summary>{t(credit ? "creditTitle" : "calculator")}</summary>
      {credit && <p>{t("creditHelp")}</p>}
      <fieldset disabled={busy}>
        {!!categories.size && (
          <label>
            {t("category")}
            <select
              value={category}
              onChange={(e) => {
                filter(e.target.value);
                choose("");
                change({});
                show(null);
                withoutGuests();
                fail("");
              }}
            >
              <option value="">{t("allCategories")}</option>
              {Array.from(categories, ([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <select
          value={id}
          aria-label={t("action")}
          onChange={(e) => {
            const selected = visible.find(
              (x) => x.action_id === e.target.value,
            );
            choose(e.target.value);
            change({ ...selected?.definition.defaults });
            show(null);
            withoutGuests();
            fail("");
          }}
        >
          <option value="">{t("action")}</option>
          {visible.map((x) => (
            <option value={x.action_id} key={x.action_id}>
              {x.definition.guide?.icon} {x.definition.name[lang]}
            </option>
          ))}
        </select>
        {action && (
          <>
            <Guidance guide={action.definition.guide} t={t} />
            <Inputs
              t={t}
              action={action}
              values={values}
              change={(v) => {
                change(v);
                show(null);
              }}
            />
            <button
              className="primary"
              disabled={missingAnswer(action.definition.questions, values)}
              onClick={async () => {
                working(true);
                fail("");
                show(null);
                try {
                  show(
                    await must(
                      sb.rpc("estimate_action", {
                        c: C,
                        a: id,
                        v: action.version,
                        inputs: values,
                      }),
                    ),
                  );
                } catch (e) {
                  fail(quoteError(e));
                } finally {
                  working(false);
                }
              }}
            >
              {t("estimate")}
            </button>
            {busy && <p role="status">{t("calculating")}</p>}
            {missingAnswer(action.definition.questions, values) && (
              <p>{t("answerFirst")}</p>
            )}
            {quote && <QuoteResult t={t} quote={quote} />}
            <Calculation t={t} d={action.definition} />
            {quote && credit && (
              <Credit
                key={round}
                t={t}
                people={credit}
                action={id}
                name={action.definition.name[lang]}
                version={action.version}
                inputs={values}
                quote={quote}
                again={() => next(round + 1)}
              />
            )}
            {quote && !credit && (
              <Evidence
                t={t}
                photoChecks={action.definition.photoChecks}
                action={id}
                version={action.version}
                inputs={values}
                sharing={sharing}
                share={share}
              />
            )}
          </>
        )}
      </fieldset>
      {error && <p role="alert">{t(error)}</p>}
    </details>
  );
}
