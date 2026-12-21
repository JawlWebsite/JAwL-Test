import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Work = { id: string; label: string; target?: string; panel?: string };
type Queue = { key: string; items: Work[]; selector: string; prefix: string };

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
  ];
  return (
    <section className="operations" aria-label={t("operationalQueue")}>
      <h3>{t("operationalQueue")}</h3>
      {failed && <p role="alert">{t("error")}</p>}
      <div className="operations-grid">
        {all.map((queue) => (
          <section className="operations-card" key={queue.key}>
            <h4>
              {t(queue.key)} <b>{queue.items.length}</b>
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
