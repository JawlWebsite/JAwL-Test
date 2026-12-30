import { useEffect, useState } from "react";
import type { Screen } from "../core/types";
import { openRecord } from "../core/records";
import { readPage, waiting } from "./queues";

type Work = { id: string; label: string; target?: string; panel?: string };
type Found = { items: Work[]; total: number };
type Queue = {
  key: string;
  selector: string;
  prefix: string;
  load: (limit: number) => Promise<Found>;
};
type Row = {
  id: string;
  description?: string;
  title?: string;
  reason?: string | null;
  submitted_at: string;
  energy_assessments?: {
    assessment_answers: Answer | Answer[];
  }[];
};
type Answer = { answer: string; created_at: string };

// Shown first in each card, and added on request.
const first = 2;
const step = 20;

const asWork = (row: Row): Work => ({
  id: row.id,
  label: row.title || row.description || row.id,
});
/** The oldest records first, with the number of all that wait. */
const oldest = async (
  list: (select: string) => Parameters<typeof readPage>[0],
  select: string,
  limit: number,
) => {
  const { rows, total } = await readPage<Row>(list(select), 0, limit);
  return { rows, total };
};
const simple =
  (list: Parameters<typeof oldest>[0], select: string) =>
  async (limit: number): Promise<Found> => {
    const { rows, total } = await oldest(list, select, limit);
    return { items: rows.map(asWork), total };
  };
const latestAnswer = (row: Row) =>
  (row.energy_assessments ?? [])
    .flatMap((entry) => entry.assessment_answers)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.answer;

const text = "id,description,submitted_at";
const queues: Queue[] = [
  {
    key: "pendingReports",
    selector: ".report-queue",
    prefix: "report-",
    load: simple(waiting.reports, text),
  },
  {
    key: "pendingPhotos",
    selector: ".discoveryQueue",
    prefix: "photo-",
    // Photos of discoveries, and of reports and transfers shared by their members.
    async load(limit) {
      const [photos, reports, transfers] = await Promise.all([
        oldest(waiting.photos, text, limit),
        oldest(waiting.reportPhotos, text, limit),
        oldest(waiting.transferPhotos, "id,reason,submitted_at", limit),
      ]);
      const items = [
        ...photos.rows.map((row) => ({ ...asWork(row), at: row.submitted_at })),
        ...reports.rows.map((row) => ({
          ...asWork(row),
          at: row.submitted_at,
          target: "report-" + row.id,
          panel: ".report-queue",
        })),
        ...transfers.rows.map((row) => ({
          id: row.id,
          label: row.reason || "",
          at: row.submitted_at,
          target: "transfer-photo-" + row.id,
          panel: ".transferPhotos",
        })),
      ].sort((a, b) => a.at.localeCompare(b.at));
      return {
        items: items.slice(0, limit),
        total: photos.total + reports.total + transfers.total,
      };
    },
  },
  {
    key: "pendingEnergy",
    selector: ".energyReview",
    prefix: "energy-",
    load: simple(waiting.energy, text),
  },
  {
    key: "clarificationReplies",
    selector: ".energyReview",
    prefix: "energy-",
    async load(limit) {
      const { rows, total } = await oldest(waiting.replies, text, limit);
      return {
        items: rows.map((row) => ({
          id: row.id,
          label: latestAnswer(row) || asWork(row).label,
        })),
        total,
      };
    },
  },
  {
    key: "pendingProposals",
    selector: ".governance",
    prefix: "proposal-",
    load: simple(waiting.proposals, "id,title,submitted_at"),
  },
];

const glyphs: Record<string, string> = {
  pendingReports: "M4 5h16v14H4z M8 9h8 M8 13h6",
  pendingPhotos: "M3 5h18v14H3z M6 16l4-4 3 3 3-5 3 6 M8 9h.01",
  pendingEnergy: "M13 2L5 13h6l-1 9 9-12h-6l1-8z",
  clarificationReplies: "M4 4h16v12H9l-5 4V4z M8 9h8",
  pendingProposals: "M4 20h16 M7 17V9 M12 17V4 M17 17v-6",
  pendingMembers:
    "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 20v-3a6 6 0 0 1 12 0v3 M17 7a3 3 0 0 1 0 6 M16 15a5 5 0 0 1 6 5",
};

function QueueIcon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}

export function Operations({
  t,
  pendingMembers,
}: Screen & {
  pendingMembers: {
    profile_id: string;
    profiles?: { display_name?: string };
  }[];
}) {
  const [found, set] = useState<Record<string, Found>>({});
  const [limits, extend] = useState<Record<string, number>>({});
  const [failed, fail] = useState(false);
  const limit = (key: string) => limits[key] ?? first;
  useEffect(() => {
    let generation = 0;
    async function load() {
      const current = ++generation;
      const results = await Promise.allSettled(
        queues.map((queue) => queue.load(limit(queue.key))),
      );
      if (current !== generation) return;
      // A queue that could not be read has no count, never a wrong one.
      set(
        Object.fromEntries(
          results.flatMap((result, i) =>
            result.status === "fulfilled"
              ? [[queues[i].key, result.value]]
              : [],
          ),
        ),
      );
      fail(results.some((result) => result.status === "rejected"));
    }
    void load();
    window.addEventListener("reports-change", load);
    return () => {
      generation++;
      window.removeEventListener("reports-change", load);
    };
  }, [limits]);
  const ready = failed || !!Object.keys(found).length;
  const all = [
    ...(ready ? queues : []).map((queue) => ({
      ...queue,
      items: found[queue.key]?.items ?? [],
      total: found[queue.key]?.total,
    })),
    {
      key: "pendingMembers",
      items: pendingMembers.slice(0, limit("pendingMembers")).map(
        (m): Work => ({
          id: m.profile_id,
          label: m.profiles?.display_name || m.profile_id,
        }),
      ),
      total: pendingMembers.length,
      selector: ".founder-member-grid",
      prefix: "member-",
    },
  ].sort((a, b) => Number(!!b.total) - Number(!!a.total));
  return (
    <section className="operations" aria-label={t("operationalQueue")}>
      <h3>{t("operationalQueue")}</h3>
      {failed && <p role="alert">{t("error")}</p>}
      <div className="operations-grid stage">
        {all.map((queue) => (
          <section
            data-queue={queue.key}
            className={
              "operations-card" +
              (queue.total ? " operations-active" : " operations-empty")
            }
            key={queue.key}
          >
            <h4>
              <span className="operations-icon">
                <QueueIcon name={queue.key} />
              </span>
              <span className="operations-title">{t(queue.key)}</span>
              <b>{queue.total ?? "–"}</b>
            </h4>
            {queue.items.map((item) => {
              const id = item.target ?? queue.prefix + item.id;
              return (
                <a
                  key={id}
                  href={"#" + id}
                  dir="auto"
                  onClick={(event) => {
                    const elsewhere = queue.key === "pendingProposals";
                    if (elsewhere) {
                      event.preventDefault();
                      window.dispatchEvent(new Event("founder-governance"));
                    }
                    setTimeout(
                      () => openRecord(item.panel ?? queue.selector, id),
                      elsewhere ? 100 : 0,
                    );
                  }}
                >
                  {item.label || t("transferPhoto")}
                </a>
              );
            })}
            {queue.items.length < (queue.total ?? 0) && (
              <button
                type="button"
                aria-label={t("more") + " · " + t(queue.key)}
                onClick={() =>
                  extend((now) => ({
                    ...now,
                    [queue.key]: (now[queue.key] ?? first) + step,
                  }))
                }
              >
                {t("more")}
              </button>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
