import { Limits, type RewardLimits } from "./RewardLimits";
import { SourceList, type Sources } from "./Sources";
import { describe, type Expression } from "./expression";
import { type PhotoCheck, Guidance, type Guide } from "./Guide";
import { Questions, type Answers, type Question } from "./Questions";
import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen, Language, Copy } from "../core/types";

const bucket = "jawl-proof";
const refresh = () => window.dispatchEvent(new Event("reports-change"));
async function normalize(file: File) {
  if (
    file.size > 12000000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error();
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
          else reject(Error());
        },
        "image/jpeg",
        0.86,
      ),
    );
  } finally {
    bitmap.close();
  }
}

type EvidenceProps = Screen & {
  photoChecks?: PhotoCheck[];
  action: string;
  version: number;
  inputs: Answers;
};
export function Evidence({
  t,
  action,
  version,
  inputs,
  photoChecks = [],
}: EvidenceProps) {
  const [confirmed, confirmPhoto] = useState<Record<string, boolean>>({});
  const complete = photoChecks.every((k) => confirmed["_" + k]);
  const [description, describe] = useState("");
  const [members, share] = useState(false),
    [guests, guest] = useState(false);
  const [file, select] = useState<File>();
  const [request, uploaded] = useState("");
  const [busy, working] = useState(false),
    [msg, message] = useState("");
  async function submit() {
    if (!file || !complete) return;
    working(true);
    try {
      const id = request || crypto.randomUUID();
      if (!request) {
        const photo = await normalize(file);
        await must(
          sb.storage.from(bucket).upload(C + "/" + id + ".jpg", photo, {
            contentType: "image/jpeg",
            cacheControl: "0",
            upsert: false,
          }),
        );
        uploaded(id);
      }
      await must(
        sb.rpc("submit_report", {
          c: C,
          a: action,
          v: version,
          inputs: { ...inputs, ...confirmed },
          description,
          request_id: id,
          share_members: members,
          share_guests: guests,
        }),
      );
      message("submitted");
      refresh();
    } catch {
      message("proofFailed");
    } finally {
      working(false);
    }
  }
  if (msg === "submitted") return <p role="status">{t(msg)}</p>;
  return (
    <fieldset disabled={busy}>
      <legend>{t("report")}</legend>
      <label>
        {t("description")}
        <textarea
          value={description}
          maxLength={1000}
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
          onChange={(e) => {
            share(e.target.checked);
            guest(false);
          }}
        />
        {t("shareMembers")}
      </label>
      <label>
        <input
          type="checkbox"
          disabled={!members}
          checked={guests}
          onChange={(e) => guest(e.target.checked)}
        />
        {t("shareGuests")}
      </label>
      <button disabled={!file || !complete} onClick={submit}>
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
  version: number;
  note: string;
  reply: string;
  share_members: boolean;
  share_guests: boolean;
  photo_approved: boolean;
  inputs: Answers;
  estimate: { joules: string; points: string };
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
  const [url, show] = useState("");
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
    if (!confirm(t(decision) + " · " + amount + " JAwL?")) return;
    await must(
      sb.rpc("review_report", {
        report_id: r.id,
        decision,
        reason,
        joules: energy,
        expected_points: amount,
        allow_photo: decision === "approved" && allow,
      }),
    );
    refresh();
  }
  return (
    <article className="card">
      <strong>
        {d.name[lang]} · {t(r.status)}
      </strong>
      <p>
        {r.profiles.display_name} · {new Date(r.submitted_at).toLocaleString()}{" "}
        · v{r.version}
      </p>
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
          {f.label[lang]} · {r.inputs[f.key]} {f.unit}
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
          {t("rate")} · {d.rate}
        </p>
        <p>
          {t("cap")} · {d.cap}
        </p>
        <p>
          {t("rounding")} ·{" "}
          {t(d.rounding === "down" ? "floorPoint" : "nearestPoint")}
        </p>
      </details>
      <p dir="ltr">
        {r.estimate.joules} J · {r.estimate.points} JAwL
      </p>
      {r.status === "approved" && (
        <strong>
          {t("approved")} · {r.approved_j} J · {r.points} JAwL
        </strong>
      )}
      {r.note && <p>{r.note}</p>}
      {r.reply && <p>{r.reply}</p>}
      <fieldset disabled={busy}>
        <button
          onClick={() =>
            act(async () =>
              show(
                (
                  await must(
                    sb.storage.from(bucket).createSignedUrl(r.proof, 45),
                  )
                ).signedUrl,
              ),
            )
          }
        >
          {t("viewProof")}
        </button>
        {url && <img alt={t("proof")} src={url} />}
        {r.share_members && (
          <p>
            {t("shareMembers")} {r.share_guests && t("shareGuests")}
          </p>
        )}
        {!admin && r.share_members && (
          <button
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
            {["approved", "clarify", "rejected"].map((k) => (
              <button key={k} onClick={() => act(() => decide(k))}>
                {t(k)}
              </button>
            ))}
          </>
        )}
        {!admin && r.status === "clarify" && (
          <>
            <textarea
              maxLength={1000}
              value={reason}
              onChange={(e) => note(e.target.value)}
            />
            <button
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
export function Reports({ t, admin = false }: Screen & { admin?: boolean }) {
  const [matches, mark] = useState<Record<string, number> | null>({});
  const [rows, set] = useState<Report[]>([]),
    [failed, fail] = useState(false);
  useEffect(() => {
    let generation = 0;
    const load = async () => {
      const current = ++generation;
      try {
        let query = sb
          .from("reports")
          .select(
            "*,profiles!reports_contributor_fkey(display_name),action_versions(definition)",
          )
          .eq("community_id", C);
        if (!admin) query = query.eq("contributor", await must(sb.rpc("me")));
        else query = query.eq("status", "pending");
        const rows: Report[] = await must(
          query.order("submitted_at", { ascending: false }),
        );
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
        mark(counts);
        set(rows);
        fail(false);
      } catch {
        if (current !== generation) return;
        set([]);
        fail(true);
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      generation++;
      window.removeEventListener("reports-change", load);
    };
  }, [admin]);
  return (
    <details>
      <summary>
        {t(admin ? "reviewQueue" : "myReports")} · {rows.length}
      </summary>
      {failed && <p role="alert">{t("error")}</p>}
      {admin && !matches && <p role="alert">{t("repeatUnavailable")}</p>}
      {rows.map((r) => (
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
