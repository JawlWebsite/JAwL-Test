import { AssessmentList } from "./Assessment";
import { useEdited } from "../core/edited";
import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";
import { Dates } from "../member/Dates";
import { ProofViewer } from "./ProofViewer";
import { Evidence } from "./Reports";
import { Pager } from "../core/Pager";
import { figure } from "../core/number";
import { Energy } from "../core/Energy";
import { mine, pageOf, readPage, useReveal, waiting } from "../founder/queues";

type Policy = { version: number; enabled: boolean; daily_limit: number };
type Original = {
  id: string;
  proof: string;
  photo_key: string;
  description: string;
  submitted_at: string;
  share_members: boolean;
  share_guests: boolean;
  discovery_energy?: {
    outcome: string;
    joules: string | null;
    points: string | null;
    why: string;
    policy: number | null;
    reviewed_at?: string;
  } | null;
  discovery_publications?: {
    approved: boolean;
    reason: string;
    trust_version?: number | null;
    decided_at?: string;
  } | null;
  discovery_withdrawals: { withdrawn_at: string } | null;
};
const changed = "discovery-policy";
function usePolicy() {
  const [rule, set] = useState<Policy>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let revision = 0;
    const load = async () => {
      const current = ++revision;
      try {
        const rows = await must(
          sb
            .from("discovery_policies")
            .select("version,enabled,daily_limit")
            .eq("community_id", C)
            .order("version", { ascending: false })
            .limit(1),
        );
        if (current !== revision) return;
        set(rows[0] ?? { version: 0, enabled: false, daily_limit: 1 });
        fail(false);
      } catch {
        if (current === revision) {
          set(undefined);
          fail(true);
        }
      }
    };
    load();
    window.addEventListener(changed, load);
    return () => {
      revision++;
      window.removeEventListener(changed, load);
    };
  }, []);
  return { rule, failed };
}
export function DiscoveryPolicy({ t }: Screen) {
  const { rule, failed } = usePolicy();
  const [busy, working] = useState(false);
  const [error, fail] = useState(false);
  const { edited, reset, onChange } = useEdited(rule?.version);
  return (
    <details className="discoveryPolicy">
      <summary>
        {t("discoveryPolicy")} {rule && "· v" + rule.version}
      </summary>
      <p>{t("discoveryPolicyHint")}</p>
      {rule && (
        <form
          key={rule.version}
          onChange={onChange}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !confirm(t("confirmPublish"))) return;
            const fields = new FormData(e.currentTarget);
            working(true);
            fail(false);
            try {
              await must(
                sb.rpc("set_discovery_policy", {
                  c: C,
                  expected: rule.version,
                  enabled: fields.has("enabled"),
                  daily_limit: Number(fields.get("limit")),
                }),
              );
              reset();
              window.dispatchEvent(new Event(changed));
            } catch {
              fail(true);
            } finally {
              working(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            <label>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={rule.enabled}
              />
              {t("enableDiscovery")}
            </label>
            <label>
              {t("discoveryLimit")}
              <input
                required
                name="limit"
                type="number"
                min="1"
                max="1000"
                step="1"
                defaultValue={rule.daily_limit}
              />
            </label>
            <button disabled={!edited}>{t("publishDiscovery")}</button>
          </fieldset>
        </form>
      )}
      {(error || failed) && (
        <p role="alert">
          {t("error")}{" "}
          <button
            onClick={() => {
              fail(false);
              window.dispatchEvent(new Event(changed));
            }}
          >
            {t("refreshNotices")}
          </button>
        </p>
      )}
    </details>
  );
}

export function Discoveries({
  t,
  historyOnly = false,
}: Screen & { historyOnly?: boolean }) {
  const { rule, failed } = usePolicy();
  const [items, set] = useState<Original[]>([]);
  const [page, go] = useState(0);
  const [more, next] = useState(false);
  const [error, fail] = useState(false);
  const [path, view] = useState("");
  const [opened, history] = useState("");
  const [form, reset] = useState(0);
  const panel = useReveal("", async (id) => {
    const found = await pageOf(await mine("discoveries"), id, 20, false);
    if (found !== undefined) go(found);
  });
  useEffect(() => {
    let revision = 0;
    const load = async () => {
      const current = ++revision;
      try {
        const owner = await must(sb.rpc("me"));
        const rows = await must(
          sb
            .from("discoveries")
            .select(
              "id,photo_key,proof,description,submitted_at,share_members,share_guests,discovery_energy(outcome,joules::text,points::text,why,policy,reviewed_at),discovery_publications(approved,reason,trust_version,decided_at),discovery_withdrawals(withdrawn_at)",
            )
            .eq("community_id", C)
            .eq("contributor", owner)
            .order("submitted_at", { ascending: false })
            .order("id", { ascending: false })
            .range(page * 20, page * 20 + 20),
        );
        if (current !== revision) return;
        next(rows.length > 20);
        set(rows.slice(0, 20));
        fail(false);
      } catch {
        if (current === revision) {
          set([]);
          fail(true);
        }
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      revision++;
      window.removeEventListener("reports-change", load);
    };
  }, [page]);
  if (!rule?.enabled && !items.length && !failed && !error) return null;
  return (
    <details ref={panel} className="discoveries">
      <summary>{t("discovery")}</summary>
      {!historyOnly && rule?.enabled && (
        <>
          <p>{t("discoveryHint")}</p>
          <p>
            {t("discoveryLimit")} · {rule.daily_limit}
          </p>
          <Evidence
            key={form}
            t={t}
            discovery={() => {
              go(0);
              reset((n) => n + 1);
            }}
          />
        </>
      )}
      {(error || failed) && <p role="alert">{t("error")}</p>}
      {items.map((row) => (
        <article key={row.id} data-record={row.id} className="card">
          {row.discovery_energy ? (
            <>
              <strong>
                {row.discovery_energy.outcome === "approved" ? (
                  <>
                    {t("approved")} ·{" "}
                    <Energy t={t} joules={row.discovery_energy.joules ?? ""} /> ·{" "}
                    <bdi>
                      {figure(row.discovery_energy.points ?? "")}{" "}
                      {t("pointsName")} · v{row.discovery_energy.policy}
                    </bdi>
                  </>
                ) : (
                  t(
                    row.discovery_energy.outcome === "rejected"
                      ? "energyRejected"
                      : "energyUndetermined",
                  )
                )}
              </strong>
              <p dir="auto">{row.discovery_energy.why}</p>
            </>
          ) : (
            <strong>{t("energyPending")}</strong>
          )}
          {row.discovery_publications && (
            <p>
              {t(
                row.discovery_publications.approved
                  ? "discoveryShared"
                  : "discoveryDeclined",
              )}{" "}
              ·{" "}
              <bdi>
                {row.discovery_publications.trust_version
                  ? t("sharedAutomatically")
                  : row.discovery_publications.reason}
              </bdi>
            </p>
          )}
          <Dates
            t={t}
            steps={[
              ["submittedOn", row.submitted_at],
              [
                row.discovery_publications?.approved === false
                  ? "discoveryDeclined"
                  : "discoveryShared",
                row.discovery_publications?.decided_at,
              ],
              [
                row.discovery_energy?.outcome === "approved"
                  ? "energyApproved"
                  : row.discovery_energy?.outcome === "rejected"
                    ? "energyRejected"
                    : "energyUndetermined",
                row.discovery_energy?.reviewed_at,
              ],
            ]}
          />
          <p dir="auto">{row.description}</p>
          <button
            aria-expanded={opened === row.id}
            onClick={() => history(opened === row.id ? "" : row.id)}
          >
            {t("assessmentHistory")}
          </button>
          {opened === row.id && (
            <AssessmentList
              contributor={!row.discovery_energy && !row.discovery_withdrawals}
              photo={row.photo_key}
              t={t}
            />
          )}
          <button onClick={() => view(row.proof)}>{t("viewProof")}</button>
          {row.share_members && !row.discovery_withdrawals ? (
            <>
              <p>
                {t("shareChoice")} ·{" "}
                {t(row.share_guests ? "guestConsent" : "membersOnly")}
              </p>
              <button
                className="danger"
                onClick={async () => {
                  if (!confirm(t("withdraw"))) return;
                  try {
                    await must(
                      sb.rpc("withdraw_discovery", { event_id: row.id }),
                    );
                    window.dispatchEvent(new Event("reports-change"));
                  } catch {
                    fail(true);
                  }
                }}
              >
                {t("withdraw")}
              </button>
            </>
          ) : (
            <p>{t("proofOnly")}</p>
          )}
        </article>
      ))}
      {page > 0 && (
        <button onClick={() => go(page - 1)}>{t("newerReports")}</button>
      )}
      {more && (
        <button onClick={() => go(page + 1)}>{t("olderReports")}</button>
      )}
      {path && <ProofViewer t={t} path={path} close={() => view("")} />}
    </details>
  );
}

function PhotoDecision({ t, row }: Screen & { row: Original }) {
  const [why, reason] = useState("");
  const [busy, working] = useState(false);
  const [failed, fail] = useState(false);
  const [viewing, show] = useState(false);
  const [inspected, inspect] = useState(false);
  const audience = t(row.share_guests ? "guestConsent" : "membersOnly");
  async function review(approve: boolean) {
    if (!why.trim() || (approve && !inspected) || busy) return;
    if (
      !confirm(
        [
          t(approve ? "publishDiscoveryPhoto" : "declineDiscoveryPhoto"),
          approve ? audience : t("proofOnly"),
          t("publicationOnly"),
        ].join("\n"),
      )
    )
      return;
    working(true);
    fail(false);
    try {
      await must(
        sb.rpc("review_discovery_photo", {
          event_id: row.id,
          approve,
          why: why.trim(),
        }),
      );
      window.dispatchEvent(new Event("reports-change"));
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <article id={"photo-" + row.id} className="card">
      <p>
        {new Date(row.submitted_at).toLocaleString()} · {audience}
      </p>
      <p dir="auto">{row.description}</p>
      <button onClick={() => show(true)}>{t("viewProof")}</button>
      {viewing && (
        <ProofViewer
          t={t}
          path={row.proof}
          close={() => show(false)}
          loaded={() => inspect(true)}
        />
      )}
      <fieldset disabled={busy}>
        <label>
          {t("photoReason")}
          <textarea
            maxLength={1000}
            value={why}
            onChange={(e) => reason(e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={!inspected || !why.trim()}
          onClick={() => review(true)}
        >
          {t("publishDiscoveryPhoto")}
        </button>
        <button
          className="danger"
          disabled={!why.trim()}
          onClick={() => review(false)}
        >
          {t("declineDiscoveryPhoto")}
        </button>
      </fieldset>
      {failed && <p role="alert">{t("error")}</p>}
    </article>
  );
}
const queueSize = 20;
export function DiscoveryQueue({ t }: Screen) {
  const [rows, list] = useState<Original[]>([]);
  const [total, count] = useState(0);
  const [page, go] = useState(0);
  const panel = useReveal("photo-", async (id) => {
    const found = await pageOf(waiting.photos, id, queueSize);
    if (found !== undefined) go(found);
  });
  const [failed, fail] = useState(false);
  const [open, expand] = useState(false);
  useEffect(() => {
    if (!open) return;
    let revision = 0;
    const load = async () => {
      const current = ++revision;
      try {
        const result = await readPage<Original>(
          waiting.photos("id,description,submitted_at,proof,share_guests"),
          page * queueSize,
          queueSize,
        );
        if (current === revision) {
          if (!result.rows.length && page) return go(0);
          list(result.rows);
          count(result.total);
          fail(false);
        }
      } catch {
        if (current === revision) {
          list([]);
          fail(true);
        }
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      revision++;
      window.removeEventListener("reports-change", load);
    };
  }, [open, page]);
  return (
    <details
      ref={panel}
      className="discoveryQueue"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>{t("discoveryQueue")}</summary>
      <p>{t("publicationOnly")}</p>
      <button onClick={() => window.dispatchEvent(new Event("reports-change"))}>
        {t("refreshNotices")}
      </button>
      {failed ? (
        <p role="alert">{t("error")}</p>
      ) : (
        <Pager
          t={t}
          page={page}
          size={queueSize}
          shown={rows.length}
          total={total}
          go={go}
          oldestFirst
        />
      )}
      {open &&
        rows.map((row) => <PhotoDecision key={row.id} row={row} t={t} />)}
    </details>
  );
}
