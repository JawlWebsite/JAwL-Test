import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import { figure } from "../core/number";
import { PhotoPicker, sendPhoto } from "../core/photo";
import type { Language, Screen } from "../core/types";
import { catalog, Quantity, type Action } from "./Designer";
import type { Answers } from "./Questions";
import { decided, reportSharing } from "./Reports";

const reasons: Record<string, string> = {
  "Demo photo limit": "photoQuota",
  "Demo upload exceeds size limit": "photoTooLarge",
  "Action changed. Reload the catalog.": "quoteVersion",
  "definition changed": "quoteVersion",
  "proof unavailable": "storePhotoUsed",
  "daily report limit": "reportsToday",
  photoInput: "photoInput",
  photoDecode: "photoDecode",
  photoTooLarge: "photoTooLarge",
};

const within = (f: { min: number; max: number; integer: boolean }, n: number) =>
  n >= f.min && n <= f.max && (!f.integer || Number.isInteger(n));
const done = ["submitted", "approvedWaiting", "approvedAtOnce"];
// One of these would be an invented reading, not one action.
const measured = ["J", "kWh", "W"];

// A distance differs each time, so the member enters it.
const asked = ["km"];

/** A report counts as one, or as the report default the Founder set in Studio. For a
    distance it counts what the member entered, which starts with that default
    (Founder decisions 2026-12-29). Undefined when one cannot describe the action: a
    measurement, several quantities, or an answer only the member can give. */
function counted({ definition: d }: Action, entered?: Answers) {
  const [field, ...more] = d.fields;
  const set = d.defaults?.[field?.key];
  const ask = asked.includes(field?.unit);
  const value = ask && entered ? entered[field.key] : (set ?? (ask ? undefined : 1));
  const amount = typeof value === "number" ? value : undefined;
  const statements = (d.questions ?? []).filter((q) => q.required);
  if (
    !field ||
    more.length ||
    (set === undefined && measured.includes(field.unit)) ||
    (!ask && (amount === undefined || !within(field, amount))) ||
    statements.some((q) => q.kind !== "checkbox")
  )
    return;
  const checks = d.photoChecks ?? [];
  const inputs: Answers = amount === undefined ? {} : { [field.key]: amount };
  const complete = amount !== undefined && within(field, amount);
  for (const q of statements) inputs[q.key] = true;
  for (const key of checks) inputs["_" + key] = true;
  return { field, ask, amount, complete, statements, checks, inputs };
}

/** A report with an action and a photo. The member reads what is counted and stated,
    and sends it. Without a count the saving has no estimate until the Founder enters
    the quantity. See 0063_quick_report.sql. */
export function QuickReport({ t }: Screen) {
  const lang = t("languageCode") as Language;
  const [actions, list] = useState<Action[]>([]);
  const [id, choose] = useState("");
  const [notes, write] = useState("");
  const [file, select] = useState<File>();
  const [sharing, share] = useState(reportSharing);
  // Kept once the photo is stored, so another attempt does not send it again.
  const [request, uploaded] = useState("");
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  const action = actions.find((x) => x.action_id === id);
  const [entered, enter] = useState<Answers>();
  const count = action && counted(action, entered);
  useEffect(() => {
    const load = () =>
      catalog(true)
        .then(list)
        .catch(() => message("error"));
    load();
    window.addEventListener("catalog-change", load);
    return () => window.removeEventListener("catalog-change", load);
  }, []);
  function keep(next?: File) {
    select(next);
    uploaded("");
    message("");
  }
  async function submit() {
    if (!action || !file || busy || count?.complete === false) return;
    working(true);
    message("");
    let stage = "photoDecode";
    try {
      const report = request || crypto.randomUUID();
      await sendPhoto([file], report, !!request, (next) => {
        if (next === "photoVerify") uploaded(report);
        stage = next;
      });
      stage = "photoSubmit";
      await must(
        sb.rpc("submit_report", {
          c: C,
          a: action.action_id,
          v: action.version,
          inputs: count?.inputs ?? null,
          description: notes.trim(),
          request_id: report,
          share_members: sharing.members,
          share_guests: sharing.guests,
        }),
      );
      choose("");
      enter(undefined);
      write("");
      keep();
      share(reportSharing);
      message(await decided(report));
      window.dispatchEvent(new Event("reports-change"));
    } catch (e) {
      const reason = reasons[(e as { message?: string })?.message ?? ""];
      message(reason ?? stage);
      // The next attempt uses the version that is published now.
      if (reason === "quoteVersion") catalog(true).then(list, () => undefined);
    } finally {
      working(false);
    }
  }
  return (
    <section className="quick-report">
      <fieldset disabled={busy}>
        <label>
          {t("action")}
          <select
            value={id}
            aria-label={t("action")}
            onChange={(e) => {
              choose(e.target.value);
              enter(undefined);
              // Another action asks again about guests.
              share({ ...sharing, guests: false });
              message("");
            }}
          >
            <option value="" />
            {actions.map((x) => (
              <option value={x.action_id} key={x.action_id}>
                {x.definition.guide?.icon} {x.definition.name[lang]}
              </option>
            ))}
          </select>
        </label>
        {action && count?.ask && (
          <Quantity
            key={action.action_id + action.version}
            t={t}
            field={count.field}
            values={count.inputs}
            change={(values) => {
              enter(values);
              message("");
            }}
          />
        )}
        <label>
          {t("reportNotes")}
          <textarea
            value={notes}
            rows={2}
            maxLength={1000}
            onChange={(e) => {
              write(e.target.value);
              message("");
            }}
          />
        </label>
        <PhotoPicker
          t={t}
          label="reportPhoto"
          file={file}
          choose={keep}
          refuse={() => message("photoInput")}
        />
        <label>
          <input
            type="checkbox"
            checked={sharing.members}
            onChange={(e) =>
              share({ members: e.target.checked, guests: false })
            }
          />
          {t("reportMembers")}
        </label>
        <label>
          <input
            type="checkbox"
            disabled={!sharing.members}
            checked={sharing.guests}
            onChange={(e) => share({ ...sharing, guests: e.target.checked })}
          />
          {t("reportGuests")}
        </label>
        {count && (
          <div className="counted">
            {count.amount !== undefined && !count.ask && (
              <p>
                {t("countedAs")} {count.field.label[lang]} ·{" "}
                <bdi>
                  {figure(count.amount)}
                  {count.field.unit !== "count" && " " + count.field.unit}
                </bdi>
              </p>
            )}
            {!!(count.statements.length + count.checks.length) && (
              <>
                <p>{t("sendingStates")}</p>
                <ul>
                  {count.statements.map((q) => (
                    <li key={q.key}>{q.label[lang]}</li>
                  ))}
                  {count.checks.map((key) => (
                    <li key={key}>{t(key)}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
        <button
          className="primary"
          disabled={!action || !file || count?.complete === false}
          onClick={submit}
        >
          {t("report")}
        </button>
      </fieldset>
      {(busy || msg) && (
        <p role={busy || done.includes(msg) ? "status" : "alert"}>
          {t(busy ? "photoSending" : msg)}
        </p>
      )}
    </section>
  );
}
