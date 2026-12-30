import { C, must, sb } from "../api";
import type { Area } from "../community/shared";
import type { Copy, Language, ModuleId, Screen } from "../core/types";
import { named } from "../core/name";

export type Notice = {
  id: string;
  kind: string;
  read_at: string | null;
  created_at: string;
};
/** Where a notice leads. A name is present only when the exact record is known. */
export type Place = {
  tab?: ModuleId | "founder";
  list?: string;
  record?: string;
  photo?: string;
  /** A record in the Community tab. */
  part?: { area: Area; id?: string };
  name?: string;
  /** Text key of the section, shown when there is no record name. */
  section: string;
};
type Entry = Place & { kinds: string[]; at?: string | null };

const history = {
  tab: "account" as const,
  list: ".personal-photos .my-reports",
  section: "myReports",
};
const discovery = {
  tab: "account" as const,
  list: ".personal-photos .discoveries",
  section: "discovery",
};
const wallet = {
  tab: "wallet" as const,
  list: ".wallet",
  section: "wallet",
};
const votes = {
  tab: "governance" as const,
  list: ".governance",
  section: "governance",
};
const forum = {
  tab: "community" as const,
  list: ".forum",
  section: "forum",
  part: { area: "forum" as const },
};
const library = {
  tab: "community" as const,
  list: ".library",
  section: "knowledge",
  part: { area: "knowledge" as const },
};
const store = {
  tab: "community" as const,
  list: ".store",
  section: "reuse",
  part: { area: "reuse" as const },
};
const safety = {
  tab: "account" as const,
  list: ".safety",
  section: "safety",
};
const review = {
  tab: "founder" as const,
  list: ".energyReview",
  section: "pendingEnergy",
};
const codes = {
  tab: "account" as const,
  list: ".recoveryCodes",
  section: "recoveryCodes",
};
// The section for a notice whose record cannot be identified.
const sections: Record<string, Place> = {
  approved: history,
  credited: history,
  clarify: history,
  discoveryShared: discovery,
  discoveryDeclined: discovery,
  energyDecision: discovery,
  newQuestion: discovery,
  newAssessment: discovery,
  transfer: wallet,
  reward: wallet,
  pledgePaid: wallet,
  rewardCorrected: wallet,
  submitted: votes,
  published: votes,
  voting: votes,
  voteClosed: votes,
  newConcern: safety,
  reviewed: safety,
  assessmentAnswered: { tab: "spiral", section: "spiral" },
  forumReply: forum,
  forumDecision: forum,
  forumReviewed: forum,
  forumPending: forum,
  forumReport: forum,
  authorNote: { ...forum, section: "community" },
  libraryDecision: library,
  libraryPending: library,
  workshopSeat: library,
  workshopChanged: library,
  workshopCancelled: library,
  storeOffer: store,
  storeRequest: store,
  storeOut: store,
  storeDecision: store,
  storeApproved: store,
  storeDeclined: store,
  storeClosed: store,
  codesRotated: codes,
  codesRevoked: codes,
  codeRedeemed: codes,
  recoveryApproved: codes,
  recoveryUsed: codes,
};

/** The caller's own records, with the time of each event that sends a notice. */
export async function loadRecords(
  admin: boolean,
  t: Screen["t"],
): Promise<Entry[]> {
  const lang = t("languageCode") as Language;
  const me = await must(sb.rpc("me"));
  const list = <T>(rows: T[] | null | undefined) =>
    Array.isArray(rows) ? rows : [];
  const found = await Promise.allSettled([
    must(
      sb
        .from("reports")
        .select("id,reviewed_at,action_versions(definition)")
        .eq("community_id", C)
        .eq("contributor", me)
        .order("submitted_at", { ascending: false })
        .limit(50),
    ).then((rows) =>
      list(rows as any[]).map((row): Entry => ({
        ...history,
        kinds: ["approved", "credited", "rejected", "clarify"],
        at: row.reviewed_at,
        record: row.id,
        name: row.action_versions?.definition?.name?.[lang],
      })),
    ),
    must(
      sb
        .from("discoveries")
        .select(
          "id,photo_key,description,discovery_energy(reviewed_at),discovery_publications(decided_at)",
        )
        .eq("community_id", C)
        .eq("contributor", me)
        .order("submitted_at", { ascending: false })
        .limit(50),
    ).then((rows) =>
      list(rows as any[]).flatMap((row): Entry[] => {
        const place = { ...discovery, record: row.id, name: row.description };
        return [
          {
            ...place,
            kinds: ["energyDecision"],
            at: row.discovery_energy?.reviewed_at,
          },
          {
            ...place,
            kinds: ["discoveryShared", "discoveryDeclined"],
            at: row.discovery_publications?.decided_at,
          },
        ];
      }),
    ),
    // RLS returns the caller's assessments, those on the caller's photos and, for the Founder, all.
    must(
      sb
        .from("energy_assessments")
        .select("photo_key,assessor,created_at,assessment_answers(created_at)")
        .eq("community_id", C)
        .order("created_at", { ascending: false })
        .limit(100),
    ).then(async (rows) => {
      const mine = await must(
        sb
          .from("discoveries")
          .select("id,photo_key,description,contributor")
          .eq("community_id", C)
          .order("submitted_at", { ascending: false })
          .limit(100),
      );
      return list(rows as any[]).flatMap((row): Entry[] => {
        const source = list(mine as any[]).find(
          (d) => d.photo_key === row.photo_key,
        );
        const answers = [row.assessment_answers ?? []].flat();
        const own = source?.contributor === me;
        return [
          ...(source && (own || admin)
            ? [
                {
                  ...(own ? discovery : review),
                  kinds: ["newQuestion", "newAssessment"],
                  at: row.created_at,
                  record: own ? source.id : "energy-" + source.id,
                  name: source.description,
                },
              ]
            : []),
          ...(row.assessor === me
            ? answers.map((answer: { created_at: string }) => ({
                tab: "spiral" as const,
                section: "spiral",
                kinds: ["assessmentAnswered"],
                at: answer.created_at,
                photo: row.photo_key,
              }))
            : []),
        ];
      });
    }),
    must(
      sb
        .from("proposals")
        .select("id,title,state,author,published_at,opened_at")
        .eq("community_id", C)
        .order("submitted_at", { ascending: false })
        .limit(50),
    ).then((rows) =>
      list(rows as any[]).flatMap((row): Entry[] => {
        const place = {
          ...votes,
          record: "proposal-" + row.id,
          name: row.title,
        };
        return [
          { ...place, kinds: ["published"], at: row.published_at },
          { ...place, kinds: ["voting"], at: row.opened_at },
          // These two decisions carry no time, so only the section is known.
          ...(row.author === me
            ? [{ ...votes, kinds: ["own-" + row.state] }]
            : []),
        ];
      }),
    ),
    must(sb.rpc("forum_events", { c: C })).then((rows) =>
      list(rows as any[]).map((row): Entry => ({
        ...forum,
        kinds: [row.kind],
        at: row.at,
        part: { area: "forum", id: row.topic },
        record: "topic-" + row.topic,
        name: row.title,
      })),
    ),
    must(sb.rpc("library_events", { c: C })).then((rows) =>
      list(rows as any[]).map((row): Entry => ({
        ...library,
        kinds: [row.kind],
        at: row.at,
        part: { area: "knowledge", id: row.item },
        record: "item-" + row.item,
        name: row.title,
      })),
    ),
    must(sb.rpc("note_events", { c: C })).then((rows) =>
      list(rows as any[]).map((row): Entry => ({
        ...(row.area === "forum" ? forum : library),
        kinds: ["authorNote"],
        at: row.at,
        part: { area: row.area, id: row.record },
        record: (row.area === "forum" ? "topic-" : "item-") + row.record,
        name: row.title,
      })),
    ),
    must(sb.rpc("store_events", { c: C })).then((rows) =>
      list(rows as any[]).map((row): Entry => ({
        ...store,
        kinds: [row.kind],
        at: row.at,
        part: { area: "reuse", id: row.object },
        record: "object-" + row.object,
        name: row.title,
      })),
    ),
    must(sb.rpc("my_wallet", { c: C, before_id: null })).then((value) =>
      list(value?.activity as any[]).map((row): Entry => ({
        ...wallet,
        kinds: [row.type === "correction" ? "rewardCorrected" : row.type],
        at: row.created_at,
        record: "transaction-" + row.id,
        name: [
          row.amount + " " + named(t, row.symbol),
          (row.counterparty as Copy | undefined)?.[lang],
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    ),
    must(
      sb
        .from("safety_requests")
        .select("id,created_at,decided_at,details")
        .eq("community_id", C)
        .order("created_at", { ascending: false })
        .limit(50),
    ).then((rows) =>
      list(rows as any[]).flatMap((row): Entry[] => {
        const place = {
          ...safety,
          record: "request-" + row.id,
          name: row.details,
        };
        return [
          { ...place, kinds: ["newConcern"], at: row.created_at },
          { ...place, kinds: ["reviewed"], at: row.decided_at },
        ];
      }),
    ),
  ]);
  return found.flatMap((x) => (x.status === "fulfilled" ? x.value : []));
}

/* The server writes a notice in the same transaction as its event, so both carry the
   identical time. Anything but one exact match falls back to the section, never to a
   guessed record. Notices hold no record ID of their own. */
export function locate(
  notice: Notice,
  records: Entry[],
  admin: boolean,
): Place | undefined {
  const exact = records.filter(
    (x) => x.at === notice.created_at && x.kinds.includes(notice.kind),
  );
  if (exact.length === 1) return exact[0];
  if (admin && ["newQuestion", "newAssessment"].includes(notice.kind))
    return review;
  if (
    ["clarify", "rejected"].includes(notice.kind) &&
    records.some((x) => x.kinds.includes("own-" + notice.kind))
  )
    return votes;
  return sections[notice.kind];
}
