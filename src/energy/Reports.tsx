import { ProofViewer } from "./ProofViewer";
import { Limits, type RewardLimits } from "./RewardLimits";
import { SourceList, type Sources } from "./Sources";
import { describe, type Expression } from "./expression";
import { type PhotoCheck, Guidance, type Guide } from "./Guide";
import { Questions, type Answers, type Question } from "./Questions";
import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen, Language, Copy } from "../core/types";
import { Dates } from "../member/Dates";

const bucket = "jawl-proof";
const refresh = () => window.dispatchEvent(new Event("reports-change"));
async function normalize(file: File) {
  if (
    file.size > 12000000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("photoInput");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const context = canvas.getContext("2d");
    if (!context) throw Error();
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size <= 5242880) resolve(blob);
          else reject(Error(blob ? "photoTooLarge" : "photoDecode"));
        },
        "image/jpeg",
        0.86,
      ),
    );
  } finally {
    bitmap.close();
  }
}

export type Sharing = { members: boolean; guests: boolean };
// Founder decision 2026-12-20: a new catalog report starts shared with members,
// never with guests. Discoveries stay opt-in (SPEC §32).
export const reportSharing: Sharing = { members: true, guests: false };
const privateProof: Sharing = { members: false, guests: false };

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
  const [own, keep] = useState(privateProof);
  const { members, guests } = choice.sharing ?? own;
  const share = choice.share ?? keep;
  const [file, select] = useState<File>();
  const [request, uploaded] = useState("");
  const [busy, working] = useState(false),
    [msg, message] = useState("");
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
      if (!request) {
        const photo = await normalize(file);
        stage = "photoUpload";
        await must(
          sb.storage.from(bucket).upload(C + "/" + id + ".jpg", photo, {
            contentType: "image/jpeg",
            cacheControl: "0",
            upsert: false,
          }),
        );
        uploaded(id);
      }
      stage = "photoVerify";
      const verification = await must(
        sb.functions.invoke("verify-proof", { body: { request_id: id } }),
      );
      if (verification?.verified !== true) throw Error("verification failed");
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
      message("submitted");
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
  if (msg === "submitted")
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
          onChange={(e) => {
            confirmPhoto({});
            message("");
            select(e.target.files?.[0]);
            uploaded("");
          }}
        />
      </label>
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
      {missing && <p>{t(missing)}</p>}
      {busy && <p role="status">{t("photoSending")}</p>}
      <button className="primary" disabled={!!missing} onClick={submit}>
        {t("report")}
      </button>
      {msg && <p role="alert">{t(msg)}</p>}
    </fieldset>
  );
}

type Report = {
  id: string;
  status: string;
  proof: string;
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
  estimate: { currencyRate?: number; joules: string; points: string };
  approved_j: number;
  points: number;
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
function Review({
  r,
  t,
  admin,
  matches,
}: Screen & { r: Report; admin: boolean; matches?: number }) {
  const [viewing, show] = useState(false);
  const [reason, note] = useState(""),
    [correction, joules] = useState(""),
    [allow, photo] = useState(false);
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
        (energy ?? r.estimate.joules) + " J · " + amount + " JAwL",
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
      </p>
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
      <Guidance t={t} guide={d.guide} />
      {!!d.photoChecks?.length && (
        <section className="proofChecks">
          <strong>{t("photoReview")}</strong>
          {d.photoChecks.map((k) => (
            <p key={k}>
              {t(k)} · {t(r.inputs["_" + k] === true ? "checked" : "unchecked")}
            </p>
          ))}
        </section>
      )}
      <Limits data={d} t={t} />
      <p>{r.description}</p>
      {d.fields.map((f) => (
        <p key={f.key}>
          {f.label[lang]} ·{" "}
          <bdi dir="ltr">
            {r.inputs[f.key]} {f.unit}
          </bdi>
          {f.entryUnit && (
            <small>
              {" "}
              · 1 {f.entryUnit.label[lang]} = {f.entryUnit.factor} {f.unit}
            </small>
          )}
        </p>
      ))}
      <Questions t={t} questions={d.questions} values={r.inputs} />
      <details>
        <summary>{t("expression")}</summary>
        <p>{d.assumptions}</p>
        <SourceList t={t} data={d} />
        <p className="formulaSummary" dir="ltr">
          {describe(d.formula, [...d.fields, ...(d.coefficients ?? [])], lang)}
        </p>
        <p>
          {t("rate")} · {r.estimate.currencyRate ?? d.rate}
        </p>
        <p>
          {t("cap")} · {d.cap}
        </p>
        <p>
          {t("rounding")} ·{" "}
          {t(d.rounding === "down" ? "floorPoint" : "nearestPoint")}
        </p>
      </details>
      <p>
        <bdi dir="ltr">
          {r.estimate.joules} J · {r.estimate.points} JAwL
        </bdi>
      </p>
      {r.status === "approved" && (
        <strong>
          {t("approved")} ·{" "}
          <bdi dir="ltr">
            {r.approved_j} J · {r.points} JAwL
          </bdi>
        </strong>
      )}
      {r.note && <p>{r.note}</p>}
      {r.reply && <p>{r.reply}</p>}
      <fieldset disabled={busy}>
        <button onClick={() => show(true)}>{t("viewProof")}</button>
        {viewing && (
          <ProofViewer t={t} path={r.proof} close={() => show(false)} />
        )}
        {!r.share_members && <p>{t("proofOnly")}</p>}
        {r.share_members && (
          <p>
            {t("shareMembers")} {r.share_guests && t("shareGuests")}
          </p>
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
                disabled={!reason.trim() && (k !== "approved" || !!correction)}
                onClick={() => act(() => decide(k))}
              >
                {t(k)}
              </button>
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
  const [rows, set] = useState<Report[]>([]),
    [failed, fail] = useState(false);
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
        } else query = query.eq("status", "pending");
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
    <details className={admin ? "report-queue" : "my-reports"}>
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
      <div className="row">
        {page > 0 && (
          <button disabled={loading} onClick={() => go(page - 1)}>
            {t("newerReports")}
          </button>
        )}
        {(!admin || total > pageSize) && !loading && !failed && (
          <span role="status">
            <bdi dir="ltr">
              {rows.length ? page * pageSize + 1 : 0}–
              {page * pageSize + rows.length} / {total}
            </bdi>
          </span>
        )}
        {(page + 1) * pageSize < total && (
          <button disabled={loading} onClick={() => go(page + 1)}>
            {t("olderReports")}
          </button>
        )}
      </div>
      {failed && <p role="alert">{t("error")}</p>}
      {admin && !matches && <p role="alert">{t("repeatUnavailable")}</p>}
      {(admin || !loading) &&
        rows.map((r) => (
          <Review
            key={r.id + r.status}
            t={t}
            admin={admin}
            r={r}
            matches={matches?.[r.id]}
          />
        ))}
    </details>
  );
}
