import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";
import { ProofViewer } from "./ProofViewer";
import { Evidence } from "./Reports";

type Policy = { version: number; enabled: boolean; daily_limit: number };
type Original = {
  id: string;
  proof: string;
  description: string;
  submitted_at: string;
  share_members: boolean;
  share_guests: boolean;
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
  return (
    <details className="discoveryPolicy">
      <summary>
        {t("discoveryPolicy")} {rule && "· v" + rule.version}
      </summary>
      <p>{t("discoveryPolicyHint")}</p>
      {rule && (
        <form
          key={rule.version}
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
            <button>{t("publishDiscovery")}</button>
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

export function Discoveries({ t }: Screen) {
  const { rule, failed } = usePolicy();
  const [items, set] = useState<Original[]>([]);
  const [page, go] = useState(0);
  const [more, next] = useState(false);
  const [error, fail] = useState(false);
  const [path, view] = useState("");
  const [form, reset] = useState(0);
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
              "id,proof,description,submitted_at,share_members,share_guests,discovery_withdrawals(withdrawn_at)",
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
    <details className="discoveries">
      <summary>{t("discovery")}</summary>
      {rule?.enabled && (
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
        <article key={row.id} className="card">
          <strong>{t("energyPending")}</strong>
          <p>{new Date(row.submitted_at).toLocaleString()}</p>
          <p dir="auto">{row.description}</p>
          <button onClick={() => view(row.proof)}>{t("viewProof")}</button>
          {row.share_members && !row.discovery_withdrawals ? (
            <>
              <p>
                {t("shareChoice")} ·{" "}
                {t(row.share_guests ? "guestConsent" : "membersOnly")}
              </p>
              <button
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
