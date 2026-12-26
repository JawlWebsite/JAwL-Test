import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Work = { id: string; label: string; target?: string; panel?: string };
type Queue = { key: string; items: Work[]; selector: string; prefix: string };

const glyphs: Record<string, string> = {
  pendingReports: "M4 5h16v14H4z M8 9h8 M8 13h6",
  pendingPhotos: "M3 5h18v14H3z M6 16l4-4 3 3 3-5 3 6 M8 9h.01",
  pendingEnergy: "M13 2L5 13h6l-1 9 9-12h-6l1-8z",
  clarificationReplies: "M4 4h16v12H9l-5 4V4z M8 9h8",
  pendingProposals: "M4 20h16 M7 17V9 M12 17V4 M17 17v-6",
  pendingMembers: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 20v-3a6 6 0 0 1 12 0v3 M17 7a3 3 0 0 1 0 6 M16 15a5 5 0 0 1 6 5",
};

function QueueIcon({ name }: { name: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}

function openRecord(selector: string, id: string) {
  const queue = document.querySelector(selector);
  if (queue instanceof HTMLDetailsElement) queue.open = true;
  const until = Date.now() + 3000;
  function focusRecord() {
    const record = document.getElementById(id);
    if (!record && Date.now() < until) {
      setTimeout(focusRecord, 50);
      return;
    }
    if (!record) return;
    const panel = record.closest("details");
    if (panel instanceof HTMLDetailsElement) panel.open = true;
    record.scrollIntoView({ behavior: "smooth", block: "start" });
    (record.querySelector("button,summary,select") as HTMLElement | null)?.focus({
      preventScroll: true,
    });
  }
  focusRecord();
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
  const [queues, setQueues] = useState<Queue[]>([]);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [reports, photos, discoveries, proposals, assessments] =
          await Promise.all([
            must(
              sb
                .from("reports")
                .select("id,description,submitted_at,status,share_members")
                .eq("community_id", C)
                .eq("status", "pending")
                .order("submitted_at", { ascending: true })
                .limit(20),
            ),
            must(
              sb
                .from("discoveries")
                .select(
                  "id,description,submitted_at,discovery_publications(),discovery_withdrawals()",
                )
                .eq("community_id", C)
                .eq("share_members", true)
                .is("discovery_publications", null)
                .is("discovery_withdrawals", null)
                .order("submitted_at", { ascending: true })
                .limit(20),
            ),
            must(
              sb
                .from("discoveries")
                .select("id,photo_key,description,submitted_at,discovery_energy()")
                .eq("community_id", C)
                .is("discovery_energy", null)
                .order("submitted_at", { ascending: true })
                .limit(20),
            ),
            must(
              sb
                .from("proposals")
                .select("id,title,state")
                .eq("community_id", C)
                .eq("state", "submitted")
                .limit(20),
            ),
            must(
              sb
                .from("energy_assessments")
                .select("id,photo_key,assessment_answers(answer)")
                .eq("community_id", C)
                .limit(100),
            ),
          ]);
        if (!active) return;
        const asWork = (
          rows: { id: string; description?: string; title?: string }[],
        ) =>
          rows.map((row) => ({
            id: row.id,
            label: row.title || row.description || row.id,
          }));
        const pendingReports = reports.filter(
          (r: { status: string }) => r.status === "pending",
        );
        const replies = assessments.flatMap(
          (entry: {
            id: string;
            photo_key: string;
            assessment_answers?:
              { answer: string } | { answer: string }[] | null;
          }) => {
            const answer = Array.isArray(entry.assessment_answers)
              ? entry.assessment_answers[0]?.answer
              : entry.assessment_answers?.answer;
            const discovery = discoveries.find(
              (row: { id: string; photo_key?: string }) =>
                row.photo_key === entry.photo_key,
            );
            return answer && discovery
              ? [{ id: discovery.id, label: answer }]
              : [];
          },
        );
        setQueues([
          {
            key: "pendingReports",
            items: asWork(pendingReports),
            selector: ".report-queue",
            prefix: "report-",
          },
          {
            key: "pendingPhotos",
            items: [
              ...asWork(photos),
              ...asWork(
                pendingReports.filter(
                  (r: { share_members: boolean }) => r.share_members,
                ),
              ).map((item) => ({
                ...item,
                target: "report-" + item.id,
                panel: ".report-queue",
              })),
            ],
            selector: ".discoveryQueue",
            prefix: "photo-",
          },
          {
            key: "pendingEnergy",
            items: asWork(discoveries),
            selector: ".energyReview",
            prefix: "energy-",
          },
          {
            key: "clarificationReplies",
            items: replies,
            selector: ".energyReview",
            prefix: "energy-",
          },
          {
            key: "pendingProposals",
            items: asWork(
              proposals.filter(
                (p: { state: string }) => p.state === "submitted",
              ),
            ),
            selector: ".governance",
            prefix: "proposal-",
          },
        ]);
        fail(false);
      } catch {
        if (active) fail(true);
      }
    }
    void load();
    window.addEventListener("reports-change", load);
    return () => {
      active = false;
      window.removeEventListener("reports-change", load);
    };
  }, []);
  const all: Queue[] = [
    ...queues,
    {
      key: "pendingMembers",
      items: pendingMembers.map((m) => ({
        id: m.profile_id,
        label: m.profiles?.display_name || m.profile_id,
      })),
      selector: ".founder-member-grid",
      prefix: "member-",
    },
  ].sort((a, b) => Number(b.items.length > 0) - Number(a.items.length > 0));
  return (
    <section className="operations" aria-label={t("operationalQueue")}>
      <h3>{t("operationalQueue")}</h3>
      {failed && <p role="alert">{t("error")}</p>}
      <div className="operations-grid stage">
        {all.map((queue) => (
          <section data-queue={queue.key} className={"operations-card" + (queue.items.length ? " operations-active" : " operations-empty")} key={queue.key}>
            <h4>
              <span className="operations-icon"><QueueIcon name={queue.key} /></span>
              <span className="operations-title">{t(queue.key)}</span>
              <b>{queue.items.length}</b>
            </h4>
            {queue.items.map((item) => (
              <a
                key={item.id}
                href={"#" + (item.target ?? queue.prefix + item.id)}
                dir="auto"
                onClick={(event) => {
                  if (queue.key === "pendingProposals") {
                    event.preventDefault();
                    window.dispatchEvent(new Event("founder-governance"));
                    setTimeout(
                      () =>
                        openRecord(
                          item.panel ?? queue.selector,
                          item.target ?? queue.prefix + item.id,
                        ),
                      100,
                    );
                  } else
                    setTimeout(
                      () =>
                        openRecord(
                          item.panel ?? queue.selector,
                          item.target ?? queue.prefix + item.id,
                        ),
                      0,
                    );
                }}
              >
                {item.label}
              </a>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
