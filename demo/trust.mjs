import { people } from "./seed.mjs";
import { checkRewardWindows } from "./reward-limits.mjs";

// The same rules as 0061_member_trust.sql, for the synthetic members only.
const keys = ["approve", "issue", "photo"];
const day = 864e5;
const current = (state, id) =>
  (state.trust ?? []).find((grant) => grant.profile_id === id);
export const trusted = (state, id, key) =>
  people.find((p) => p.id === id)?.role === "member" &&
  !!current(state, id)?.permissions.includes(key);

export function trustApi({ path, person, body, state, save, json }) {
  const founder = person?.role === "founder";
  if (path === "/rest/v1/trust_grants")
    return json(
      (state.trust ?? []).filter(
        (grant) => founder || grant.profile_id === person?.id,
      ),
    );
  if (path !== "/rest/v1/rpc/set_trust") return false;
  const member = people.find((p) => p.id === body.p);
  if (!founder || member?.role !== "member")
    return json({ message: "active member required" }, 403);
  const allowed = keys.filter((key) => body.allowed?.includes(key));
  if (allowed.length !== body.allowed?.length)
    throw Error("invalid permissions");
  const now = current(state, member.id);
  if (String(now?.permissions ?? []) === String(allowed))
    return json(now?.version ?? 0);
  if (body.expected !== (now?.version ?? 0))
    throw Error("permissions changed, reload");
  (state.trust ??= []).unshift({
    profile_id: member.id,
    version: body.expected + 1,
    permissions: allowed,
    created_at: new Date().toISOString(),
  });
  save(state);
  return json(body.expected + 1);
}

/** The same measurements on the same action version within 24 hours. */
export const similarReport = (row, others) =>
  others.some(
    (r) =>
      r.estimate &&
      r.version === row.version &&
      Date.parse(row.submitted_at) - Date.parse(r.submitted_at) < day &&
      Object.entries(row.inputs).every(
        ([key, value]) => typeof value !== "number" || r.inputs[key] === value,
      ),
  );

/** Approves a new report when the member may, and otherwise leaves it as it is. */
export function decideTrusted(state, row, others) {
  const may = (key) => trusted(state, row.contributor, key);
  const { dailyCap, weeklyCap } = row.action_versions.definition;
  const points = Number(row.estimate.points);
  const mine = others.filter(
    (r) =>
      r.contributor === row.contributor &&
      r.action_id === row.action_id &&
      r.status !== "rejected",
  );
  if (!may("approve") || !(dailyCap || weeklyCap) || !(points > 0) || !(Number(row.estimate.joules) > 0) || similarReport(row, mine))
    return false;
  try {
    checkRewardWindows(
      mine
        .filter((r) => r.status === "approved")
        .map((r) => ({ ...r, points: r.points ?? r.estimate.points })),
      points,
      dailyCap,
      weeklyCap,
    );
  } catch {
    return false;
  }
  Object.assign(row, {
    status: "approved",
    trust_version: current(state, row.contributor).version,
    approved_j: Number(row.estimate.joules),
    points: may("issue") ? points : null,
    photo_approved: row.share_members && may("photo"),
    reviewed_at: row.submitted_at,
    awaiting: [
      ...(may("issue") ? [] : ["issue"]),
      ...(row.share_members && !may("photo") ? ["photo"] : []),
    ],
  });
  return true;
}

/** The part of an automatic approval that waits for the Founder. */
export function finishReport(row, { part, accept, expected_points, reason }) {
  if (!row.awaiting?.includes(part)) throw Error("already decided");
  if (!accept && !reason?.trim()) throw Error("reason required");
  if (part === "photo") row.photo_approved = accept && row.share_members;
  else {
    const amount = accept ? Number(row.estimate.points) : 0;
    if (accept && Number(expected_points) !== amount)
      throw Error("confirm exact reward");
    row.points = amount;
  }
  if (reason?.trim()) row.note = reason.trim();
  row.awaiting = row.awaiting.filter((key) => key !== part);
}
