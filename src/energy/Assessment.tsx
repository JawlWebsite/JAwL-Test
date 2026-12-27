import { useEffect, useState } from "react";
import { useEdited } from "../core/edited";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Rule = {
  version: number;
  estimates: boolean;
  questions: boolean;
  notices: boolean;
  daily_limit: number;
};
const fields = [
  "formula",
  "measurements",
  "assumptions",
  "references",
  "comments",
] as const;
export type Entry = {
  id: string;
  kind: "estimate" | "question";
  joules: string | null;
  created_at: string;
  evidence: Record<string, string>;
  assessor: string;
  assessment_answers?: { answer: string } | null;
  assessment_moderation?: {
    version: number;
    hidden: boolean;
    reason: string;
  }[];
  prior?: { previous: string } | null;
  next?: { successor: string } | null;
};
const changes = "assessment-policy";
function useRule() {
  const [rule, set] = useState<Rule>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let generation = 0;
    const load = async () => {
      const current = ++generation;
      try {
        const rows = await must(
          sb
            .from("assessment_policies")
            .select("version,estimates,questions,notices,daily_limit")
            .eq("community_id", C)
            .order("version", { ascending: false })
            .limit(1),
        );
        if (current !== generation) return;
        set(
          rows[0] ?? {
            version: 0,
            estimates: false,
            questions: false,
            notices: false,
            daily_limit: 1,
          },
        );
        fail(false);
      } catch {
        if (current === generation) {
          set(undefined);
          fail(true);
        }
      }
    };
    load();
    window.addEventListener(changes, load);
    return () => {
      generation++;
      window.removeEventListener(changes, load);
    };
  }, []);
  return { rule, error };
}

export function Participation({ t }: Screen) {
  const { rule, error } = useRule();
  const { edited, reset, onChange } = useEdited(rule?.version);
  const [busy, working] = useState(false);
  const [failed, fail] = useState(false);
  return (
    <details className="assessmentPolicy">
      <summary>
        {t("assessmentSettings")} {rule && "· v" + rule.version}
      </summary>
      <p>{t("assessmentPrivacy")}</p>
      {rule && (
        <form
          key={rule.version}
          onChange={onChange}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !confirm(t("confirmPublish"))) return;
            const data = new FormData(e.currentTarget);
            working(true);
            fail(false);
            try {
              await must(
                sb.rpc("set_assessment_policy", {
                  c: C,
                  expected: rule.version,
                  estimates: data.has("estimates"),
                  questions: data.has("questions"),
                  notices: data.has("notices"),
                  daily_limit: Number(data.get("limit")),
                }),
              );
              reset();
              window.dispatchEvent(new Event(changes));
            } catch {
              fail(true);
            } finally {
              working(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            {(["estimates", "questions", "notices"] as const).map((key) => (
              <label key={key}>
                <input type="checkbox" name={key} defaultChecked={rule[key]} />
                {t("permit_" + key)}
              </label>
            ))}
            <label>
              {t("assessmentLimit")}
              <input
                type="number"
                required
                name="limit"
                min="1"
                max="1000"
                defaultValue={rule.daily_limit}
              />
            </label>
            <button disabled={!edited}>{t("saveParticipation")}</button>
          </fieldset>
        </form>
      )}
      {(error || failed) && (
        <p role="alert">
          {t("error")}
          <button
            onClick={() => {
              fail(false);
              window.dispatchEvent(new Event(changes));
            }}
          >
            {t("refreshNotices")}
          </button>
        </p>
      )}
    </details>
  );
}

function DiscussionAction({
  t,
  row,
  staff,
  refresh,
}: Screen & { row: Entry; staff: boolean; refresh: () => void }) {
  const [body, edit] = useState("");
  const [busy, working] = useState(false);
  const [error, fail] = useState(false);
  const current = row.assessment_moderation?.[0];
  async function save() {
    if (!body.trim() || busy || !confirm(t("confirmDiscussion"))) return;
    working(true);
    fail(false);
    try {
      await must(
        staff
          ? sb.rpc("moderate_assessment", {
              a: row.id,
              expected: current?.version ?? 0,
              hide: !current?.hidden,
              why: body.trim(),
            })
          : sb.rpc("answer_assessment", { a: row.id, body: body.trim() }),
      );
      edit("");
      refresh();
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <div>
      {staff &&
        row.assessment_moderation?.map((item) => (
          <p key={item.version}>
            v{item.version} ·{" "}
            {t(item.hidden ? "assessmentHidden" : "assessmentRestored")} ·{" "}
            <bdi>{item.reason}</bdi>
          </p>
        ))}
      <label>
        {t(staff ? "moderationReason" : "answerQuestion")}
        <textarea
          dir="auto"
          disabled={busy}
          maxLength={staff ? 500 : 2000}
          value={body}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <button type="button" disabled={busy || !body.trim()} onClick={save}>
        {t(
          staff
            ? current?.hidden
              ? "restoreAssessment"
              : "hideAssessment"
            : "sendAnswer",
        )}
      </button>
      {error && <p role="alert">{t("assessmentFailed")}</p>}
    </div>
  );
}

export function AssessmentList({
  t,
  photo,
  revision = 0,
  selection,
  contributor,
  revise,
  staff,
}: Screen & {
  photo: string;
  revision?: number;
  contributor?: boolean;
  staff?: boolean;
  revise?: (row: Entry) => void;
  selection?: {
    selected: string[];
    toggle: (row: Entry) => void;
    copy: (row: Entry) => void;
  };
}) {
  const [reload, update] = useState(0);
  const [owner, identify] = useState<string>();
  const personal = !!revise;
  useEffect(() => {
    if (personal)
      must(sb.rpc("me"))
        .then(identify)
        .catch(() => identify(undefined));
  }, [personal]);
  const [entries, list] = useState<Entry[]>([]);
  const [failed, fail] = useState(false);
  const [page, go] = useState(0);
  useEffect(() => {
    let stale = false;
    must(
      sb
        .from("energy_assessments")
        .select(
          "id,kind,joules::text,created_at,evidence,assessor,assessment_answers(answer),assessment_moderation(version,hidden,reason),prior:assessment_revisions!assessment_revisions_successor_fkey(previous),next:assessment_revisions!assessment_revisions_previous_fkey(successor)",
        )
        .order("version", {
          referencedTable: "assessment_moderation",
          ascending: false,
        })
        .eq("community_id", C)
        .eq("photo_key", photo)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(page * 10, page * 10 + 10),
    )
      .then((rows) => {
        if (!stale) {
          list(rows);
          fail(false);
        }
      })
      .catch(() => {
        if (!stale) {
          list([]);
          fail(true);
        }
      });
    return () => {
      stale = true;
    };
  }, [photo, revision, page, reload]);
  return (
    <>
      {failed && <p role="alert">{t("error")}</p>}
      {entries.slice(0, 10).map((row) => (
        <details key={row.id} className="assessmentRecord">
          <summary>
            {row.kind === "estimate"
              ? t("proposedJoules") + " · " + row.joules + " J"
              : t("askDetails")}{" "}
            · {new Date(row.created_at).toLocaleString()}
          </summary>
          {row.assessment_moderation?.[0]?.hidden && (
            <strong>{t("assessmentHidden")}</strong>
          )}
          {row.kind === "estimate" && (
            <p>
              {t("estimateRecord")} · <bdi>{row.id.slice(0, 8)}</bdi>
              {row.prior && (
                <>
                  {" "}
                  · {t("revises")} <bdi>{row.prior.previous.slice(0, 8)}</bdi>
                </>
              )}
              {row.next && (
                <>
                  {" "}
                  · {t("revisedBy")} <bdi>{row.next.successor.slice(0, 8)}</bdi>
                </>
              )}
            </p>
          )}
          {selection &&
            !row.assessment_moderation?.[0]?.hidden &&
            row.kind === "estimate" && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={selection.selected.includes(row.id)}
                    onChange={() => selection.toggle(row)}
                  />
                  {t("useEstimate")}
                </label>
                <button type="button" onClick={() => selection.copy(row)}>
                  {t("copyEstimate")}
                </button>
              </>
            )}
          {(row.kind === "estimate" ? fields : ["question"]).map(
            (k) =>
              row.evidence[k] && (
                <p key={k}>
                  <strong>{t("assessment_" + k)}</strong> ·{" "}
                  <bdi>{row.evidence[k]}</bdi>
                </p>
              ),
          )}
          {row.assessment_answers && (
            <p>
              {t("assessmentAnswered")} ·{" "}
              <bdi>{row.assessment_answers.answer}</bdi>
            </p>
          )}
          {revise &&
            owner &&
            owner === row.assessor &&
            row.kind === "estimate" &&
            !row.next && (
              <button type="button" onClick={() => revise(row)}>
                {t("reviseEstimate")}
              </button>
            )}
          {(selection ||
            staff ||
            (contributor &&
              row.kind === "question" &&
              !row.assessment_answers)) && (
            <DiscussionAction
              row={row}
              staff={!!selection || !!staff}
              t={t}
              refresh={() => {
                if (selection?.selected.includes(row.id)) selection.toggle(row);
                update((n) => n + 1);
              }}
            />
          )}
        </details>
      ))}
      {page > 0 && (
        <button type="button" onClick={() => go(page - 1)}>
          {t("newerReports")}
        </button>
      )}
      {entries.length > 10 && (
        <button type="button" onClick={() => go(page + 1)}>
          {t("olderReports")}
        </button>
      )}
    </>
  );
}

export default function Assessment({
  t,
  photo,
  closed,
}: Screen & { photo: string; closed: boolean }) {
  return closed ? (
    <details>
      <summary>{t("assessmentHistory")}</summary>
      <AssessmentList t={t} photo={photo} />
    </details>
  ) : (
    <OpenAssessment t={t} photo={photo} />
  );
}
function OpenAssessment({ t, photo }: Screen & { photo: string }) {
  const { rule, error } = useRule();
  const [kind, choose] = useState<"estimate" | "question">();
  const [previous, base] = useState<Entry>();
  const [request, renew] = useState(() => crypto.randomUUID());
  const [revision, refresh] = useState(0);
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  return (
    <section className="assessment">
      {error && <p role="alert">{t("error")}</p>}
      {rule && (rule.estimates || rule.questions) && (
        <>
          <p>{t("assessmentPrivacy")}</p>
          <p>
            {t("assessmentLimit")} · {rule.daily_limit}
          </p>
          {!kind && (
            <>
              {rule.estimates && (
                <button
                  onClick={() => {
                    choose("estimate");
                    message("");
                  }}
                >
                  {t("estimateDiscovery")}
                </button>
              )}
              {rule.questions && (
                <button
                  onClick={() => {
                    choose("question");
                    message("");
                  }}
                >
                  {t("askDetails")}
                </button>
              )}
            </>
          )}
          {kind && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const data = new FormData(e.currentTarget);
                const evidence = Object.fromEntries(
                  (kind === "estimate" ? fields : ["question"])
                    .map((k) => [k, String(data.get(k) ?? "").trim()])
                    .filter(([, v]) => v),
                );
                working(true);
                message("");
                try {
                  await must(
                    sb.rpc(
                      previous ? "revise_assessment" : "submit_assessment",
                      {
                        ...(previous
                          ? { a: previous.id }
                          : { c: C, photo, kind }),
                        request_id: request,
                        joules:
                          kind === "estimate"
                            ? String(data.get("joules"))
                            : null,
                        evidence,
                      },
                    ),
                  );
                  message("assessmentSaved");
                  renew(crypto.randomUUID());
                  base(undefined);
                  choose(undefined);
                  refresh((n) => n + 1);
                } catch {
                  message("assessmentFailed");
                } finally {
                  working(false);
                }
              }}
            >
              <fieldset disabled={busy}>
                {previous && (
                  <legend>
                    {t("reviseEstimate")} · {previous.id.slice(0, 8)}
                  </legend>
                )}
                {kind === "estimate" && (
                  <label>
                    {t("proposedJoules")}
                    <input
                      type="number"
                      name="joules"
                      defaultValue={previous?.joules ?? ""}
                      required
                      step="any"
                      min="0"
                      max="1000000000000000000"
                    />
                  </label>
                )}
                {(kind === "estimate" ? fields : ["question"]).map((k) => (
                  <label key={k}>
                    {t("assessment_" + k)}
                    <textarea
                      dir="auto"
                      name={k}
                      defaultValue={previous?.evidence[k] ?? ""}
                      required={k !== "comments"}
                      maxLength={2000}
                    />
                  </label>
                ))}
                <button>{t("sendAssessment")}</button>
                <button
                  type="button"
                  onClick={() => {
                    base(undefined);
                    choose(undefined);
                    renew(crypto.randomUUID());
                    message("");
                  }}
                >
                  {t("cancel")}
                </button>
              </fieldset>
            </form>
          )}
        </>
      )}
      {msg && <p role="status">{t(msg)}</p>}
      <AssessmentList
        key={revision}
        t={t}
        photo={photo}
        revise={
          !kind && rule?.estimates
            ? (row) => {
                base(row);
                choose("estimate");
                renew(crypto.randomUUID());
                message("");
              }
            : undefined
        }
      />
    </section>
  );
}
