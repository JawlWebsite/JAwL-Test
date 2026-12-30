import { useLayoutEffect, useRef } from "react";
import { C, must, sb } from "../api";

/* What waits for the Founder. The overview counts and the review lists read the same
   definition, so a count always matches its list. */
const from = (table: string, select: string) =>
  sb.from(table).select(select, { count: "exact" }).eq("community_id", C);
const undecided = (select: string) =>
  from("discoveries", select + ",discovery_energy()").is(
    "discovery_energy",
    null,
  );
/* A report also waits after an automatic approval that left its points or its photo
   to the Founder. See awaiting in 0061_member_trust.sql. */
export const openReport = "status.eq.pending,awaiting.neq.{}";
const openPhoto =
  "and(status.eq.pending,share_members.is.true),awaiting.cs.{photo}";
export const waiting = {
  reports: (select: string) => from("reports", select).or(openReport),
  reportPhotos: (select: string) => from("reports", select).or(openPhoto),
  photos: (select: string) =>
    from(
      "discoveries",
      select + ",discovery_publications(),discovery_withdrawals()",
    )
      .eq("share_members", true)
      .is("discovery_publications", null)
      .is("discovery_withdrawals", null),
  transferPhotos: (select: string) =>
    from("transfers", select)
      .eq("share_members", true)
      .is("shown", null)
      .is("removed_at", null)
      .neq("state", "cancelled"),
  energy: undecided,
  /** The archive, not a queue. */
  decided: (select: string) =>
    from("discoveries", select + ",discovery_energy()").not(
      "discovery_energy",
      "is",
      null,
    ),
  /** Discoveries without a decision whose contributor answered a question. */
  replies: (select: string) =>
    undecided(
      select +
        ",energy_assessments!inner(id,assessment_answers!inner(answer,created_at))",
    ),
  proposals: (select: string) =>
    from("proposals", select).eq("state", "submitted"),
};
type Query = ReturnType<typeof from>;
/** The caller's own records, for a member's history. */
export async function mine(table: "reports" | "discoveries") {
  const me = await must(sb.rpc("me"));
  return (select: string) => from(table, select).eq("contributor", me);
}

/** One page in a fixed order, with the exact number of rows on all pages. */
export async function readPage<T>(
  query: Query,
  offset: number,
  size: number,
  ascending = true,
): Promise<{ rows: T[]; total: number }> {
  const result = await query
    .order("submitted_at", { ascending })
    .order("id", { ascending })
    .range(offset, offset + size - 1);
  // The page is past the end, for example after its last record was decided.
  if (result.status === 416) return { rows: [], total: 0 };
  if (result.error) throw result.error;
  const rows = result.data as unknown as T[];
  return { rows, total: result.count ?? offset + rows.length };
}

/** The page of the list that holds a record, or undefined when it no longer waits. */
export async function pageOf(
  list: (select: string) => Query,
  id: string,
  size: number,
  ascending = true,
): Promise<number | undefined> {
  const found = await list("id,submitted_at").eq("id", id);
  if (found.error) throw found.error;
  const row = (found.data as unknown as { submitted_at: string }[])[0];
  if (!row) return;
  const at = `"${row.submitted_at}"`;
  const side = ascending ? "lt" : "gt";
  const before = await list("id")
    .or(
      `submitted_at.${side}.${at},and(submitted_at.eq.${at},id.${side}.${id})`,
    )
    .limit(1);
  if (before.error) throw before.error;
  return Math.floor((before.count ?? 0) / size);
}

/** Shows the page of a record when a link leads to it. See openRecord. */
export function useReveal(prefix: string, show: (id: string) => Promise<void>) {
  const list = useRef<HTMLDetailsElement>(null);
  const latest = useRef(show);
  latest.current = show;
  useLayoutEffect(() => {
    const element = list.current;
    const reveal = (event: Event) => {
      const id = (event as CustomEvent<string | undefined>).detail;
      if (id?.startsWith(prefix) && !document.getElementById(id))
        // The list itself is shown when the record cannot be found.
        latest.current(id.slice(prefix.length)).catch(() => undefined);
    };
    element?.addEventListener("reveal", reveal);
    return () => element?.removeEventListener("reveal", reveal);
  }, [prefix]);
  return list;
}
