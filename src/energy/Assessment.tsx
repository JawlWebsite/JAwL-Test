import { useEffect, useState } from "react";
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
            <button>{t("saveParticipation")}</button>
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

export function AssessmentList({
  t,
  photo,
  revision = 0,
  selection,
}: Screen & {
  photo: string;
  revision?: number;
  selection?: {
    selected: string[];
    toggle: (row: Entry) => void;
    copy: (row: Entry) => void;
  };
}) {
  const [entries, list] = useState<Entry[]>([]);
  const [failed, fail] = useState(false);
  const [page, go] = useState(0);
  useEffect(() => {
    let stale = false;
    must(
      sb
        .from("energy_assessments")
        .select("id,kind,joules::text,created_at,evidence")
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
  }, [photo, revision, page]);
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
          {selection && row.kind === "estimate" && (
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

export default function Assessment({ t, photo }: Screen & { photo: string }) {
  const { rule, error } = useRule();
  const [kind, choose] = useState<"estimate" | "question">();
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
                    sb.rpc("submit_assessment", {
                      c: C,
                      photo,
                      request_id: request,
                      kind,
                      joules:
                        kind === "estimate" ? String(data.get("joules")) : null,
                      evidence,
                    }),
                  );
                  message("assessmentSaved");
                  renew(crypto.randomUUID());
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
                {kind === "estimate" && (
                  <label>
                    {t("proposedJoules")}
                    <input
                      type="number"
                      name="joules"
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
                      required={k !== "comments"}
                      maxLength={2000}
                    />
                  </label>
                ))}
                <button>{t("sendAssessment")}</button>
                <button
                  type="button"
                  onClick={() => {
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
      <AssessmentList key={revision} t={t} photo={photo} />
    </section>
  );
}
