import { useEffect, useRef, useState } from "react";
import { C, must, sb } from "../api";
import { figure } from "../core/number";
import { acceptsPhoto, sendPhoto } from "../core/photo";
import type { Language, Screen } from "../core/types";
import { catalog, type Action } from "./Designer";
import type { Answers } from "./Questions";
import { decided, reportSharing } from "./Reports";

const reasons: Record<string, string> = {
  "Demo photo limit": "photoQuota",
  "Demo upload exceeds size limit": "photoTooLarge",
  "Action changed. Reload the catalog.": "quoteVersion",
  "definition changed": "quoteVersion",
  photoInput: "photoInput",
  photoDecode: "photoDecode",
  photoTooLarge: "photoTooLarge",
};

const done = ["submitted", "approvedWaiting", "approvedAtOnce"];
// One of these would be an invented reading, not one action.
const measured = ["J", "kWh", "W"];

/** Every report counts as one, or as the report default the Founder set in Studio
    (Founder decision 2026-12-29). Undefined when one cannot describe the action: a
    measurement, several quantities, or an answer only the member can give. */
function counted({ definition: d }: Action) {
  const [field, ...more] = d.fields;
  const set = d.defaults?.[field?.key];
  const amount = set ?? 1;
  const statements = (d.questions ?? []).filter((q) => q.required);
  if (
    !field ||
    more.length ||
    (set === undefined && measured.includes(field.unit)) ||
    amount < field.min ||
    amount > field.max ||
    statements.some((q) => q.kind !== "checkbox")
  )
    return;
  const checks = d.photoChecks ?? [];
  const inputs: Answers = { [field.key]: amount };
  for (const q of statements) inputs[q.key] = true;
  for (const key of checks) inputs["_" + key] = true;
  return { field, amount, statements, checks, inputs };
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
  const [preview, show] = useState("");
  const [sharing, share] = useState(reportSharing);
  // Kept once the photo is stored, so another attempt does not send it again.
  const [request, uploaded] = useState("");
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const action = actions.find((x) => x.action_id === id);
  const count = action && counted(action);
  useEffect(() => {
    const load = () =>
      catalog(true)
        .then(list)
        .catch(() => message("error"));
    load();
    window.addEventListener("catalog-change", load);
    return () => window.removeEventListener("catalog-change", load);
  }, []);
  useEffect(() => {
    if (!file) return show("");
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function keep(next?: File) {
    select(next);
    uploaded("");
    message("");
  }
  async function submit() {
    if (!action || !file || busy) return;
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
      write("");
      keep();
      share(reportSharing);
      message(await decided(report));
      window.dispatchEvent(new Event("reports-change"));
    } catch (e) {
      message(reasons[(e as { message?: string })?.message ?? ""] ?? stage);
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
        <span className="label" id="report-photo">
          {t("reportPhoto")}
        </span>
        <input
          ref={picker}
          hidden
          type="file"
          aria-labelledby="report-photo"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            // The same file can be chosen again after it was removed.
            e.target.value = "";
            if (!chosen) return;
            if (acceptsPhoto(chosen)) keep(chosen);
            else message("photoInput");
          }}
        />
        {preview ? (
          <div className="chosen-photo">
            <img src={preview} alt={t("reportPhoto")} />
            <div className="row">
              <button type="button" onClick={() => picker.current?.click()}>
                {t("replacePhoto")}
              </button>
              <button type="button" onClick={() => keep()}>
                {t("remove")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="pick-photo"
            onClick={() => picker.current?.click()}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
              <path
                d="M8.5 6 10 4h4l1.5 2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle
                cx="12"
                cy="12.5"
                r="3.2"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
            {t("pickPhoto")}
          </button>
        )}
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
            <p>
              {t("countedAs")} {count.field.label[lang]} ·{" "}
              <bdi>
                {figure(count.amount)}
                {count.field.unit !== "count" && " " + count.field.unit}
              </bdi>
            </p>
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
          disabled={!action || !file}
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
