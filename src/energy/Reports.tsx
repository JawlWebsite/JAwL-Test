import { ProofViewer } from "./ProofViewer";
import { Limits, type RewardLimits } from "./RewardLimits";
import { SourceList, type Sources } from "./Sources";
import { describe, type Expression } from "./expression";
import { type PhotoCheck, Guidance, type Guide } from "./Guide";
import {
  Questions,
  missingAnswer,
  type Answers,
  type Question,
} from "./Questions";
import { Inputs, quoteError, type Action } from "./Designer";
import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import { acceptsPhoto, sendPhoto } from "../core/photo";
import { figure } from "../core/number";
import { Energy, energyText } from "../core/Energy";
import { Pager } from "../core/Pager";
import {
  mine,
  openReport,
  pageOf,
  useReveal,
  waiting,
} from "../founder/queues";
import type { Screen, Language, Copy } from "../core/types";
import { Dates } from "../member/Dates";
import { latest, readTrust, type Permission } from "./trust";

const refresh = () => window.dispatchEvent(new Event("reports-change"));
export type Sharing = { members: boolean; guests: boolean };
// Founder decisions 2026-12-20 and 2026-12-26: new reports and discoveries start
// shared with members, never with guests.
export const reportSharing: Sharing = { members: true, guests: false };

/** What the server decided about a report that was just sent, as a message key. */
export async function decided(id: string) {
  // The report is sent either way, so a failed read only shows less.
  const { data } = await sb
    .from("reports")
    .select("status,points")
    .eq("id", id)
    .maybeSingle();
  if (data?.status !== "approved") return "submitted";
  return data.points === null ? "approvedWaiting" : "approvedAtOnce";
}

type EvidenceProps = Screen &
  (
    | {
        discovery: () => void;
        sharing?: never;
        share?: never;
        photoChecks?: never;
        action?: never;
        version?: never;
        inputs?: never;
      }
    | {
        discovery?: never;
        // Held by the calculator, so a new estimate keeps the member's choice.
        sharing: Sharing;
        share: (choice: Sharing) => void;
        photoChecks?: PhotoCheck[];
        action: string;
        version: number;
        inputs: Answers;
      }
  );
export function Evidence({
  discovery,
  t,
  action,
  version,
  inputs,
  photoChecks = [],
  ...choice
}: EvidenceProps) {
  const [confirmed, confirmPhoto] = useState<Record<string, boolean>>({});
  const complete = photoChecks.every((k) => confirmed["_" + k]);
  const [description, describe] = useState("");
  const [own, keep] = useState(reportSharing);
  const { members, guests } = choice.sharing ?? own;
  const share = choice.share ?? keep;
  const [file, select] = useState<File>();
  const [second, add] = useState<File>();
  const [request, uploaded] = useState("");
  const [busy, working] = useState(false),
    [msg, message] = useState("");
  // What the server decides for this member at once. See 0061_member_trust.sql.
  const [trusted, trust] = useState<Permission[]>([]);
  useEffect(() => {
    readTrust().then(
      (grants) => trust(grants[0]?.permissions ?? []),
      () => undefined,
    );
  }, []);
  const photoAtOnce =
    members &&
    trusted.includes("photo") &&
    (!!discovery || trusted.includes("approve"));
  const missing = !file
    ? "photoRequired"
    : discovery && !description.trim()
      ? "descriptionRequired"
      : !complete
        ? "photoConfirm"
        : "";
  async function submit() {
    if (!file || missing || busy) return;
    working(true);
    message("");
    let stage = "photoDecode";
    try {
      const id = request || crypto.randomUUID();
      await sendPhoto([file, second], id, !!request, (next) => {
        if (next === "photoVerify") uploaded(id);
        stage = next;
      });
      stage = "photoSubmit";
      await must(
        sb.rpc(discovery ? "submit_discovery" : "submit_report", {
          c: C,
          ...(discovery
            ? {}
            : { a: action, v: version, inputs: { ...inputs, ...confirmed } }),
          description,
          request_id: id,
          share_members: members,
          share_guests: guests,
        }),
      );
      let result = "submitted";
      if (!discovery && trusted.includes("approve")) {
        result = await decided(id);
      }
      message(result);
      choice.share?.(reportSharing);
      refresh();
    } catch (e) {
      const reason = (e as { message?: string })?.message;
      const known: Record<string, string> = {
        "daily discovery limit": "discoveryBlocked",
        "discovery disabled": "discoveryDisabled",
        "Demo photo limit": "photoQuota",
        "Demo upload exceeds size limit": "photoTooLarge",
        "Action changed. Reload the catalog.": "quoteVersion",
        "definition changed": "quoteVersion",
        photoInput: "photoInput",
        photoDecode: "photoDecode",
        photoTooLarge: "photoTooLarge",
      };
      message(known[reason ?? ""] ?? stage);
    } finally {
      working(false);
    }
  }
  function choose(input: HTMLInputElement, keep: (file?: File) => void) {
    const chosen = input.files?.[0];
    // Say at once that a file cannot be used, not after the form is sent.
    const usable = !chosen || acceptsPhoto(chosen);
    if (!usable) input.value = "";
    confirmPhoto({});
    message(usable ? "" : "photoInput");
    keep(usable ? chosen : undefined);
    uploaded("");
  }
  if (["submitted", "approvedWaiting", "approvedAtOnce"].includes(msg))
    return (
      <>
        <p role="status">{t(msg)}</p>
        {discovery && (
          <button onClick={discovery}>{t("anotherDiscovery")}</button>
        )}
      </>
    );
  return (
    <fieldset disabled={busy}>
      <legend>{t("report")}</legend>
      <label>
        {t("description")}
        <textarea
          value={description}
          required={!!discovery}
          maxLength={discovery ? 2000 : 1000}
          onChange={(e) => describe(e.target.value)}
        />
      </label>
      <label>
        {t("proof")}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => choose(e.target, select)}
        />
      </label>
      {!discovery && (
        <label>
          {t("proofSecond")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={!file}
            onChange={(e) => choose(e.target, add)}
          />
          <small>{t("proofSecondHelp")}</small>
        </label>
      )}
      {!!photoChecks.length && (
        <fieldset disabled={!file}>
          <legend>{t("photoConfirm")}</legend>
          {photoChecks.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={confirmed["_" + k] ?? false}
                required
                onChange={(e) =>
                  confirmPhoto({ ...confirmed, ["_" + k]: e.target.checked })
                }
              />
              {t(k)}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        <input
          type="checkbox"
          checked={members}
          onChange={(e) => share({ members: e.target.checked, guests: false })}
        />
        {t("shareMembers")}
      </label>
      <label>
        <input
          type="checkbox"
          disabled={!members}
          checked={guests}
          onChange={(e) => share({ members, guests: e.target.checked })}
        />
        {t("shareGuests")}
      </label>
      <p className="audience" aria-live="polite">
        {t("shareChoice")} ·{" "}
        <strong>
          {t(guests ? "guestConsent" : members ? "membersOnly" : "proofOnly")}
        </strong>
      </p>
      {photoAtOnce && <p>{t("photoAtOnce")}</p>}
      {missing && <p>{t(missing)}</p>}
      {busy && <p role="status">{t("photoSending")}</p>}
      <button className="primary" disabled={!!missing} onClick={submit}>
        {t("report")}
      </button>
      {msg && <p role="alert">{t(msg)}</p>}
    </fieldset>
  );
}

/** Physical energy and the community's points, each under its own name. */
export function Amounts({
  t,
  joules,
  points,
}: Screen & { joules?: string; points?: string }) {
  if (joules === undefined || points === undefined)
    return (
      <dl className="amounts">
        <div>
          <dt>{t("estimatedSaving")}</dt>
          <dd>{t("notEvaluated")}</dd>
        </div>
      </dl>
    );
  return (
    <dl className="amounts">
      <div>
        <dt>{t("estimatedSaving")}</dt>
        <dd>
          <Energy t={t} joules={joules} exact />
        </dd>
      </div>
      <div>
        <dt>{t("estimatedReward")}</dt>
        <dd>
          <bdi>
            {figure(points)} {t("pointsName")}
          </bdi>
        </dd>
      </div>
    </dl>
  );
}

type Report = {
  id: string;
  contributor: string;
  status: string;
  /** Set when the server approved the report under the member's permissions. */
  trust_version?: number | null;
  awaiting?: ("issue" | "photo")[];
  /** Empty only when the Founder recorded the action without a photo. */
  proof: string | null;
  recorded_by?: string | null;
  description: string;
  submitted_at: string;
  reviewed_at?: string | null;
  version: number;
  note: string;
  reply: string;
  share_members: boolean;
  share_guests: boolean;
  photo_approved: boolean;
  inputs: Answers;
  /** Empty until the Founder enters the quantity of a quick report. */
  estimate: {
    currencyRate?: number;
    /** Points for each approved report, under the rule of the day it was sent. */
    fixedReward?: number;
    joules: string;
    points: string;
  } | null;
  evaluated_by?: string | null;
  /** False while a photo the Founder added waits for the member's agreement. */
  named?: boolean;
  approved_j: number;
  points: number | null;
  profiles: { display_name: string };
  action_versions: {
    definition: Sources &
      RewardLimits & {
        name: Copy;
        fields: {
          label: Copy;
          unit: string;
          key: string;
          entryUnit?: { label: Copy; factor: number };
        }[];
        questions?: Question[];
        guide?: Guide;
        photoChecks?: PhotoCheck[];
        formula: Expression;
        rate: number;
        cap: number;
        rounding?: "down" | "nearest";
        assumptions: string;
      };
  };
};
/** The Founder enters or corrects the quantity and answers of a report. */
function Evaluate({ t, r }: Screen & { r: Report }) {
  const [values, change] = useState<Answers>(
    // Without what the member confirmed about the photo, which the server keeps.
    Object.fromEntries(
      Object.entries(r.estimate ? r.inputs : {}).filter(([k]) => k[0] !== "_"),
    ),
  );
  const [error, fail] = useState("");
  const d = r.action_versions.definition;
  return (
    <fieldset className="evaluate">
      {!r.estimate && <legend>{t("estimate")}</legend>}
      <Inputs
        t={t}
        action={
          { action_id: r.id, version: r.version, definition: d } as Action
        }
        values={values}
        change={change}
      />
      <button
        disabled={
          d.fields.some((f) => values[f.key] === undefined) ||
          missingAnswer(d.questions, values)
        }
        onClick={async () => {
          fail("");
          try {
            await must(
              sb.rpc("evaluate_report", { report_id: r.id, inputs: values }),
            );
            refresh();
          } catch (e) {
            fail(quoteError(e));
          }
        }}
      >
        {t(r.estimate ? "updateQuantity" : "estimate")}
      </button>
      {error && <p role="alert">{t(error)}</p>}
    </fieldset>
  );
}
function Review({
  r,
  t,
  admin,
  matches,
  share = false,
}: Screen & {
  r: Report;
  admin: boolean;
  matches?: number;
  /** The member's photos are shared unless the Founder unticks one. */
  share?: boolean;
}) {
  const [viewing, show] = useState(false);
  const [reason, note] = useState(""),
    [correction, joules] = useState(""),
    [allow, photo] = useState(share);
  const [busy, working] = useState(false),
    [error, fail] = useState("");
  const lang = t("languageCode") as Language,
    d = r.action_versions.definition;
  async function act(operation: () => Promise<void>) {
    working(true);
    fail("");
    try {
      await operation();
    } catch (e) {
      const message =
        typeof e === "object" && e && "message" in e ? e.message : "";
      fail(
        message === "daily reward limit"
          ? "dailyBlocked"
          : message === "weekly reward limit"
            ? "weeklyBlocked"
            : message === "not an active member of this community"
              ? "memberBlocked"
              : "error",
      );
    } finally {
      working(false);
    }
  }
  async function decide(decision: string) {
    const energy = decision === "approved" && correction ? correction : null;
    const amount =
      decision === "approved"
        ? await must(
            sb.rpc("review_quote", { report_id: r.id, joules: energy }),
          )
        : 0;
    const publish = decision === "approved" && allow && r.share_members;
    const audience = !publish
      ? "proofOnly"
      : r.share_guests
        ? "guestConsent"
        : "membersOnly";
    const summary = [
      d.name[lang] + " · " + r.profiles.display_name,
      t(decision),
    ];
    if (decision === "approved")
      summary.push(
        energyText(t, energy ?? r.estimate!.joules) +
          " · " +
          figure(amount) +
          " " +
          t("pointsName"),
        t(audience),
      );
    if (!confirm(summary.join("\n"))) return;
    await must(
      sb.rpc("review_report", {
        report_id: r.id,
        decision,
        reason,
        joules: energy,
        expected_points: amount,
        allow_photo: publish,
      }),
    );
    refresh();
  }
  /** The part of an automatic approval that was left to the Founder. */
  async function finish(part: "issue" | "photo", accept: boolean) {
    const amount = figure(r.estimate!.points) + " " + t("pointsName");
    const chosen = t(
      part === "issue"
        ? accept
          ? "issuePoints"
          : "declinePoints"
        : accept
          ? "approvePhoto"
          : "declinePhoto",
    );
    const audience =
      part === "photo" && accept
        ? t(r.share_guests ? "guestConsent" : "membersOnly")
        : part === "issue"
          ? amount
          : "";
    const who = d.name[lang] + " · " + r.profiles.display_name;
    if (!confirm([who, chosen, audience].filter(Boolean).join("\n"))) return;
    await must(
      sb.rpc("finish_report", {
        report_id: r.id,
        part,
        accept,
        expected_points: part === "issue" ? r.estimate!.points : null,
        reason: reason.trim() || null,
      }),
    );
    refresh();
  }
  return (
    <article
      id={admin ? "report-" + r.id : undefined}
      data-record={r.id}
      className="card"
    >
      <strong>
        {d.name[lang]} · {t(r.status)}
      </strong>
      <p>
        {r.profiles.display_name} · v{r.version}
        {r.trust_version && " · " + t("approvedAutomatically")}
      </p>
      {r.recorded_by && (
        <p>
          <strong>
            {t("recordedForYou")}
            {!r.proof && " · " + t("withoutPhoto")}
          </strong>
        </p>
      )}
      <Dates
        t={t}
        steps={[
          ["submittedOn", r.submitted_at],
          ["discoveryShared", r.photo_approved && r.reviewed_at],
          [
            r.status === "approved" ? "energyApproved" : r.status,
            r.status !== "pending" && r.reviewed_at,
          ],
        ]}
      />
      {!!matches && (
        <p role="alert">
          <strong>
            {t("possibleRepeat")} · {matches}
          </strong>{" "}
          {t("repeatCheck")}
        </p>
      )}
      {/* What was not confirmed stays in sight. The rest waits under the details. */}
      {d.photoChecks
        ?.filter((k) => "_" + k in r.inputs && r.inputs["_" + k] !== true)
        .map((k) => (
          <p key={k} role="alert">
            {t(k)} · {t("unchecked")}
          </p>
        ))}
      <p>{r.description}</p>
      {(r.estimate ? d.fields : []).map((f) => (
        <p key={f.key}>
          {f.label[lang]} ·{" "}
          <bdi dir="ltr">
            {figure(r.inputs[f.key] as number)}
            {f.unit !== "count" && " " + f.unit}
          </bdi>
          {f.entryUnit && (
            <small>
              {" "}
              · 1 {f.entryUnit.label[lang]} = {f.entryUnit.factor} {f.unit}
            </small>
          )}
        </p>
      ))}
      {r.estimate && (
        <Questions
          t={t}
          questions={d.questions?.filter(
            (q) => q.kind !== "checkbox" || r.inputs[q.key] !== true,
          )}
          values={r.inputs}
        />
      )}
      <details className="report-details">
        <summary>{t("actionStepBasics")}</summary>
        <Guidance t={t} guide={d.guide} />
        {!!d.photoChecks?.some((k) => "_" + k in r.inputs) && (
          <section className="proofChecks">
            <strong>{t("photoReview")}</strong>
            {d.photoChecks!.map((k) => (
              <p key={k}>
                {t(k)} ·{" "}
                {t(r.inputs["_" + k] === true ? "checked" : "unchecked")}
              </p>
            ))}
          </section>
        )}
        {r.estimate && (
          <Questions t={t} questions={d.questions} values={r.inputs} />
        )}
        <Limits data={d} t={t} />
        <strong>{t("expression")}</strong>
        <p>{d.assumptions}</p>
        <SourceList t={t} data={d} />
        <p className="formulaSummary" dir="ltr">
          {describe(d.formula, [...d.fields, ...(d.coefficients ?? [])], lang)}
        </p>
        {r.estimate?.fixedReward ? (
          <p>
            {t("rewardFixed")} · {figure(r.estimate.fixedReward)}{" "}
            {t("pointsName")}
          </p>
        ) : (
          <>
        <p>
          {t("rate")} · {figure(r.estimate?.currencyRate ?? d.rate)}
        </p>
        <p>
          {t("cap")} · {figure(d.cap)}
        </p>
        <p>
          {t("rounding")} ·{" "}
          {t(d.rounding === "down" ? "floorPoint" : "nearestPoint")}
        </p>
          </>
        )}
      </details>
      <Amounts t={t} joules={r.estimate?.joules} points={r.estimate?.points} />
      {r.status === "approved" && (
        <strong>
          {t("approved")} ·{" "}
          <Energy t={t} joules={r.approved_j} />
          {r.points !== null && (
            <>
              {" · "}
              <bdi>{figure(r.points) + " " + t("pointsName")}</bdi>
            </>
          )}
          {r.points === null && " · " + t("pointsWaiting")}
        </strong>
      )}
      {r.note && <p>{r.note}</p>}
      {r.reply && <p>{r.reply}</p>}
      <fieldset disabled={busy}>
        {r.proof && (
          <button onClick={() => show(true)}>{t("viewProof")}</button>
        )}
        {viewing && r.proof && (
          <ProofViewer t={t} path={r.proof} close={() => show(false)} />
        )}
        {!r.share_members && <p>{t("proofOnly")}</p>}
        {r.share_members && r.named !== false && (
          <p>
            {t("shareMembers")} {r.share_guests && t("shareGuests")}
          </p>
        )}
        {!admin && r.share_members && r.named === false && (
          <button
            className="primary"
            onClick={() =>
              act(async () => {
                await must(sb.rpc("name_photo", { report_id: r.id }));
                refresh();
              })
            }
          >
            {t("namePhoto")}
          </button>
        )}
        {!admin && r.share_members && (
          <button
            className="danger"
            onClick={() =>
              act(async () => {
                await must(sb.rpc("withdraw_photo", { report_id: r.id }));
                refresh();
              })
            }
          >
            {t("withdraw")}
          </button>
        )}
        {admin &&
          r.status === "pending" &&
          (r.estimate ? (
            <details className="update-quantity">
              <summary>{t("updateQuantity")}</summary>
              <Evaluate t={t} r={r} />
            </details>
          ) : (
            <Evaluate t={t} r={r} />
          ))}
        {admin && r.status === "pending" && (
          <>
            <label>
              {t("reviewNote")}
              <textarea
                maxLength={1000}
                value={reason}
                onChange={(e) => note(e.target.value)}
              />
            </label>
            <label>
              {t("correction")}
              <input
                type="number"
                min="0"
                value={correction}
                onChange={(e) => joules(e.target.value)}
              />
            </label>
            {correction && (
              <p>
                <Energy t={t} joules={correction} />
              </p>
            )}
            {r.share_members && (
              <label>
                <input
                  type="checkbox"
                  checked={allow}
                  onChange={(e) => photo(e.target.checked)}
                />
                {t("approvePhoto")}
              </label>
            )}
            {!reason.trim() && <small>{t("reasonNeeded")}</small>}
            {["approved", "clarify", "rejected"].map((k) => (
              <button
                key={k}
                className={{ approved: "primary", rejected: "danger" }[k]}
                disabled={
                  k === "approved" && !r.estimate
                    ? true
                    : !reason.trim() && (k !== "approved" || !!correction)
                }
                onClick={() => act(() => decide(k))}
              >
                {t(k)}
              </button>
            ))}
          </>
        )}
        {admin && !!r.awaiting?.length && (
          <>
            <label>
              {t("declineNote")}
              <textarea
                maxLength={1000}
                value={reason}
                onChange={(e) => note(e.target.value)}
              />
            </label>
            {r.awaiting.map((part) => (
              <p key={part}>
                <button
                  className="primary"
                  onClick={() => act(() => finish(part, true))}
                >
                  {t(part === "issue" ? "issuePoints" : "approvePhoto")}
                </button>
                <button
                  className="danger"
                  disabled={!reason.trim()}
                  onClick={() => act(() => finish(part, false))}
                >
                  {t(part === "issue" ? "declinePoints" : "declinePhoto")}
                </button>
              </p>
            ))}
          </>
        )}
        {!admin && r.status === "clarify" && (
          <>
            <textarea
              aria-label={t("clarificationAnswer")}
              maxLength={1000}
              value={reason}
              onChange={(e) => note(e.target.value)}
            />
            <button
              className="primary"
              onClick={() =>
                act(async () => {
                  await must(
                    sb.rpc("reply_report", { report_id: r.id, answer: reason }),
                  );
                  refresh();
                })
              }
            >
              {t("reply")}
            </button>
          </>
        )}
      </fieldset>
      {error && <p role="alert">{t(error)}</p>}
    </article>
  );
}
const pageSize = 24;
const emptyFilters = {
  status: "",
  sharing: "",
  category: "",
  from: "",
  through: "",
};
type Filters = typeof emptyFilters;

function GalleryFilters({
  t,
  apply,
}: Screen & { apply: (filters: Filters) => void }) {
  const [draft, edit] = useState(emptyFilters);
  const invalid = !!draft.through && draft.from > draft.through;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) apply(draft);
      }}
    >
      <fieldset>
        <label>
          {t("reportState")}
          <select
            value={draft.status}
            onChange={(e) => edit({ ...draft, status: e.target.value })}
          >
            <option value="">{t("anyOption")}</option>
            {["pending", "approved", "clarify", "rejected"].map((k) => (
              <option value={k} key={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("shareChoice")}
          <select
            value={draft.sharing}
            onChange={(e) => edit({ ...draft, sharing: e.target.value })}
          >
            <option value="">{t("anyOption")}</option>
            {["proofOnly", "membersOnly", "guestConsent"].map((k) => (
              <option value={k} key={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("categoryExact")}
          <input
            value={draft.category}
            onChange={(e) => edit({ ...draft, category: e.target.value })}
          />
        </label>
        {(["from", "through"] as const).map((key) => (
          <label key={key}>
            {t(key === "from" ? "submittedFrom" : "submittedThrough")}
            <input
              type="date"
              max="9999-12-31"
              value={draft[key]}
              onChange={(e) => edit({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
        {invalid && <p role="alert">{t("dateOrder")}</p>}
        <button disabled={invalid}>{t("applyFilters")}</button>
        <button
          type="button"
          onClick={() => {
            edit(emptyFilters);
            apply(emptyFilters);
          }}
        >
          {t("clearFilters")}
        </button>
      </fieldset>
    </form>
  );
}
export function Reports({ t, admin = false }: Screen & { admin?: boolean }) {
  const lang = t("languageCode") as Language;
  const [filters, filter] = useState(emptyFilters);
  const [page, go] = useState(0);
  const [total, count] = useState(0);
  const [loading, wait] = useState(true);
  const [matches, mark] = useState<Record<string, number> | null>({});
  const [sharing, trust] = useState<string[]>([]);
  const [rows, set] = useState<Report[]>([]),
    [failed, fail] = useState(false);
  const panel = useReveal(admin ? "report-" : "", async (id) => {
    const list = admin ? waiting.reports : await mine("reports");
    const found = await pageOf(list, id, pageSize, false);
    if (found === undefined) return;
    filter(emptyFilters);
    go(found);
  });
  useEffect(() => {
    let generation = 0;
    const load = async () => {
      const current = ++generation;
      try {
        wait(true);
        const embed =
          filters.category && !admin
            ? "action_versions!inner"
            : "action_versions";
        let query = sb
          .from("reports")
          .select(
            "*,profiles!reports_contributor_fkey(display_name)," +
              embed +
              "(definition)",
            { count: "exact" },
          )
          .eq("community_id", C);
        if (!admin) {
          query = query.eq("contributor", await must(sb.rpc("me")));
          if (filters.status) query = query.eq("status", filters.status);
          if (filters.sharing)
            query = query
              .eq("share_members", filters.sharing !== "proofOnly")
              .eq("share_guests", filters.sharing === "guestConsent");
          if (filters.category)
            query = query.eq(
              "action_versions.definition->guide->category->>" + lang,
              filters.category,
            );
          if (filters.from)
            query = query.gte(
              "submitted_at",
              new Date(filters.from + "T00:00").toISOString(),
            );
          if (filters.through) {
            const end = new Date(filters.through + "T00:00");
            end.setDate(end.getDate() + 1);
            query = query.lt("submitted_at", end.toISOString());
          }
        } else query = query.or(openReport);
        const result = await query
          .range(page * pageSize, (page + 1) * pageSize - 1)
          .order("submitted_at", { ascending: false })
          .order("id", { ascending: false });
        if (result.error) {
          if (result.status === 416 && page > 0 && current === generation) {
            go(0);
            return;
          }
          throw result.error;
        }
        const rows = result.data as unknown as Report[];
        if (!rows.length && page > 0 && current === generation) return go(0);
        // Without this list a photo only needs the Founder's own tick.
        const grants =
          admin && rows.length ? await readTrust().catch(() => []) : [];
        let counts: Record<string, number> | null = {};
        if (admin && rows.length) {
          try {
            counts = await must(
              sb.rpc("report_matches", { c: C, ids: rows.map((r) => r.id) }),
            );
          } catch {
            counts = null;
          }
        }
        if (current !== generation) return;
        count(result.count ?? rows.length);
        mark(counts);
        trust(
          rows
            .map((r) => r.contributor)
            .filter((id) => latest(grants, id)?.permissions.includes("photo")),
        );
        set(rows);
        fail(false);
      } catch {
        if (current !== generation) return;
        set([]);
        count(0);
        fail(true);
      } finally {
        if (current === generation) wait(false);
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      generation++;
      window.removeEventListener("reports-change", load);
    };
  }, [admin, filters, page, lang]);
  return (
    <details ref={panel} className={admin ? "report-queue" : "my-reports"}>
      <summary>
        {t(admin ? "reviewQueue" : "myReports")} · {total}
      </summary>
      {!admin && (
        <details className="gallery-filters">
          <summary>{t("galleryFilter")}</summary>
          <GalleryFilters
            t={t}
            apply={(next) => {
              filter({ ...next, category: next.category.trim() });
              go(0);
            }}
          />
        </details>
      )}
      {!failed && (!admin || total > pageSize) && (
        <Pager
          t={t}
          page={page}
          size={pageSize}
          shown={rows.length}
          total={total}
          go={go}
          busy={loading}
        />
      )}
      {failed && <p role="alert">{t("error")}</p>}
      {admin && !matches && <p role="alert">{t("repeatUnavailable")}</p>}
      {(admin || !loading) &&
        rows.map((r) => (
          <Review
            key={
              r.id + r.status + (r.awaiting ?? "") + (r.estimate?.joules ?? "")
            }
            share={r.share_members && sharing.includes(r.contributor)}
            t={t}
            admin={admin}
            r={r}
            matches={matches?.[r.id]}
          />
        ))}
    </details>
  );
}
