import { Energy } from "../core/Energy";
import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

const columns = [
  "period",
  "action_id",
  "version",
  "boundary",
  "actions",
  "joules",
  "issued",
] as const;
type Monthly = Record<(typeof columns)[number], string | number>;
type Report = {
  counts: Record<string, string | number>;
  monthly: Monthly[];
  branches: { name: string; status: string; version: number }[];
};
type Entry = {
  id: number;
  created_at: string;
  operation: string;
  entity: string;
  actor: string;
  reason?: string;
  old_value: unknown;
  new_value: unknown;
};

function download(report: Report, csv: boolean) {
  // CSV uses only typed numeric fields, fixed boundary names, UUIDs and dates.
  const body = csv
    ? [
        columns.join(","),
        ...report.monthly.map((row) => columns.map((c) => row[c]).join(",")),
      ].join("\r\n")
    : JSON.stringify(report, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: csv ? "text/csv" : "application/json" }),
  );
  a.download = csv ? "jawl-energy-by-month.csv" : "jawl-summary.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Dashboard({ t }: Screen) {
  const [report, set] = useState<Report>();
  const [entries, audit] = useState<Entry[]>([]);
  const [error, fail] = useState(false);
  async function load(before?: number) {
    try {
      if (!before) {
        const result = await must(sb.rpc("founder_dashboard", { c: C }));
        if (!result?.counts) throw Error();
        set(result);
      }
      let query = sb
        .from("audit_log")
        .select(
          "id,created_at,operation,entity,actor,reason,old_value,new_value",
        )
        .eq("community_id", C);
      if (before) query = query.lt("id", before);
      const rows = await must(
        query.order("id", { ascending: false }).limit(20),
      );
      audit((previous) => (before ? [...previous, ...rows] : rows));
      fail(false);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    const refresh = () => load();
    refresh();
    window.addEventListener("reports-change", refresh);
    return () => window.removeEventListener("reports-change", refresh);
  }, []);
  return (
    <details>
      <summary>{t("dashboard")}</summary>
      <button onClick={() => load()}>{t("refreshNotices")}</button>
      {error && <p role="alert">{t("error")}</p>}
      {report && (
        <>
          <div className="metrics">
            {Object.entries(report.counts).map(([k, v]) => (
              <span key={k}>
                <b>{v}</b>
                {t(k)}
              </span>
            ))}
          </div>
          <h3>{t("branches")}</h3>
          {report.branches.map((b) => (
            <p key={b.name}>
              {b.name} ·{" "}
              {t(b.status === "active" ? "enabledBranch" : "disabledBranch")} ·
              v{b.version}
            </p>
          ))}
          <h3>{t("monthly")}</h3>
          {report.monthly.map((row) => (
            <details key={[row.period, row.action_id, row.version].join(":")}>
              <summary>
                {row.period} · {t(String(row.boundary))} ·{" "}
                <Energy t={t} joules={row.joules} />
              </summary>
              <p>
                {row.action_id} v{row.version} · {row.actions}{" "}
                {t("approvedActions")} · {row.issued} {t("pointsName")}
              </p>
            </details>
          ))}
          <div className="row">
            <button onClick={() => download(report, true)}>CSV</button>
            <button onClick={() => download(report, false)}>JSON</button>
          </div>
          <h3>{t("audit")}</h3>
          {entries.map((row) => (
            <details key={row.id}>
              <summary>
                {new Date(row.created_at).toLocaleString()} · {row.operation}
              </summary>
              <p>
                {row.entity} · {row.actor}
              </p>
              {row.operation === "publish_config" &&
              typeof row.new_value === "object" &&
              row.new_value !== null &&
              !("version" in row.new_value) ? (
                <p>{t("versions")}</p>
              ) : (
                <pre dir="ltr">
                  {JSON.stringify(row.old_value)} →{" "}
                  {JSON.stringify(row.new_value)}
                </pre>
              )}
              <p>{row.reason}</p>
            </details>
          ))}
          {entries.length > 0 && entries.length % 20 === 0 && (
            <button onClick={() => load(entries.at(-1)?.id)}>
              {t("more")}
            </button>
          )}
        </>
      )}
    </details>
  );
}
