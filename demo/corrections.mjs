import { people } from "./seed.mjs";
import { discoveryCredits } from "./discovery.mjs";
import { balanceUnits } from "./wallet.mjs";
import { notify } from "./notifications.mjs";

export function correctionApi({
  path,
  method,
  person,
  body,
  state,
  save,
  json,
}) {
  if (
    method !== "POST" ||
    !["reward_history", "correct_reward"].some(
      (op) => path === "/rest/v1/rpc/" + op,
    )
  )
    return false;
  if (person?.role !== "founder")
    return json({ message: "Founder required" }, 403);
  const corrections = (state.corrections ??= []);
  const credits = [
    ...(state.reports ?? [])
      .filter((row) => row.status === "approved")
      .map((row) => ({
        ...row,
        action: row.action_versions.definition.name,
        report: row.id,
      })),
    ...discoveryCredits(state).map((row) => ({
      ...row,
      report: row.id.slice("discovery:".length),
      action: { he: "פעולה סביבתית חדשה", en: "Environmental discovery" },
    })),
  ]
    .filter((row) => row.points > 0)
    .sort(
      (a, b) =>
        b.reviewed_at.localeCompare(a.reviewed_at) || b.id.localeCompare(a.id),
    );
  if (path.endsWith("/reward_history")) {
    const cursor = credits.findIndex((row) => row.id === body.before_id);
    return json(
      credits.slice(cursor + 1, cursor + 26).map((row) => {
        const member = people.find((p) => p.id === row.contributor);
        const correction = corrections.find(
          (item) => item.report === row.report,
        );
        return {
          receipt: row.id,
          report: row.report,
          member: member.he,
          username: member.profile.username,
          action: row.action,
          version: row.version,
          approved: row.reviewed_at,
          points: String(row.points),
          corrected: correction ? String(correction.corrected) : null,
        };
      }),
    );
  }
  const credit = credits.find((row) => row.report === body.report_id);
  const corrected = Number(body.corrected_points);
  const why = typeof body.why === "string" ? body.why.trim() : "";
  if (
    !credit ||
    credit.contributor === person.id ||
    Number(body.expected_points) !== credit.points ||
    !/^\d+(\.\d{1,3})?$/.test(String(body.corrected_points)) ||
    corrected < 0 ||
    corrected >= credit.points ||
    !why ||
    why.length > 500
  )
    throw Error("Invalid reward correction");
  const units = Math.round(credit.points * 1000) - Math.round(corrected * 1000);
  const prior = corrections.find((row) => row.report === credit.report);
  if (prior) {
    if (prior.units === units && prior.why === why) return json(prior.id);
    throw Error("Reward already corrected");
  }
  const owner = people.find((p) => p.id === credit.contributor);
  if (balanceUnits(state, owner) < units) throw Error("Insufficient balance");
  const id = "demo-correction:" + credit.report;
  corrections.unshift({
    id,
    report: credit.report,
    contributor: owner.id,
    units,
    corrected,
    why,
    created_at: new Date().toISOString(),
  });
  notify(state, owner.id, "rewardCorrected", id);
  save(state);
  return json(id);
}
