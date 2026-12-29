import { notify } from "./notifications.mjs";
import { people } from "./seed.mjs";
import { balanceUnits, earnedUnits } from "./wallet.mjs";

const day = 86_400_000;
const policy = {
  version: 1,
  model: "linear",
  days: 7,
  quorum: 50,
  threshold: 50,
  changes: true,
};
const time = () => new Date().toISOString();
const key = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function governance(state) {
  const seed = {
    category: "גינה קהילתית / Community garden",
    voting_policies: policy,
    submitted_at: "2026-12-18T00:00:00Z",
  };
  return (state.governance ??= {
    policies: [policy],
    proposals: [
      {
        ...seed,
        id: "e1000000-0000-4000-8000-000000000001",
        author: "maya",
        state: "submitted",
        title: "מד צריכה להשאלה / Loan a plug-in power meter",
        description:
          "החזיקו מד משותף בסדנה / Keep a shared meter in the workshop.",
        rationale: "מדידה לפני דיווח / Measure before reporting.",
      },
      {
        ...seed,
        id: "e1000000-0000-4000-8000-000000000002",
        author: "lior",
        state: "voting",
        title: "עמדת ייבוש משותפת / Shared drying station",
        description: "התקינו מתלה בגינה / Install a drying rack in the garden.",
        rationale: "פחות שימוש במאווררים / Use fans less often.",
        deadline: "2099-01-01T00:00:00Z",
        weights: Object.fromEntries(people.map((p) => [p.id, p.balance])),
        ballots: { yael: true, amir: false },
      },
      {
        ...seed,
        id: "e1000000-0000-4000-8000-000000000003",
        author: "amir",
        state: "closed",
        title: "בדיקת נורות במחסן / Audit storeroom lighting",
        description: "רשמו הספק ושעות שימוש / Record wattage and hours of use.",
        rationale: "בסיס למדידת חיסכון / Establish a baseline.",
        deadline: "2026-12-19T00:00:00Z",
        weights: Object.fromEntries(people.map((p) => [p.id, p.balance])),
        ballots: { yael: true, lior: true },
        passed: true,
        implementation: "planned",
        implementation_note: "המדידה בשבוע הבא / Measurements next week",
      },
    ],
  });
}

function tally(row, id) {
  const { weights, ballots, voting_policies: rule } = row;
  const total = Object.values(weights).reduce((sum, n) => sum + n, 0);
  let yes = 0,
    no = 0;
  for (const [voter, choice] of Object.entries(ballots)) {
    if (choice) yes += weights[voter];
    else no += weights[voter];
  }
  const percentage = (part, all) =>
    all ? Math.round((part / all) * 10000) / 100 : 0;
  return {
    total,
    yes,
    no,
    mine: weights[id] ?? 0,
    choice: ballots[id] ?? null,
    participants: Object.keys(ballots).length,
    participation: percentage(yes + no, total),
    support: percentage(yes, yes + no),
    passed:
      total > 0 &&
      (yes + no) * 100 >= total * rule.quorum &&
      yes * 100 > (yes + no) * rule.threshold,
  };
}

export function governanceApi({
  path,
  method,
  person,
  query,
  body,
  state,
  json,
  save,
}) {
  const endpoint = path.split("/").at(-1);
  const tables = ["voting_policies", "proposals"];
  const operations = [
    "propose",
    "review_proposal",
    "set_voting_policy",
    "tally",
    "vote",
    "close_vote",
    "track_decision",
  ];
  if (
    !(
      method === "GET" &&
      path === "/rest/v1/" + endpoint &&
      tables.includes(endpoint)
    ) &&
    !(
      method === "POST" &&
      path === "/rest/v1/rpc/" + endpoint &&
      operations.includes(endpoint)
    )
  )
    return false;
  const data = governance(state);
  const founder = person?.role === "founder";
  const reject = (message) => json({ code: "P0001", message }, 400);
  const commit = (value) => {
    save(state);
    return json(value);
  };
  const row = data.proposals.find((p) => p.id === (body.p ?? body.proposal_id));
  const active = ["published", "voting", "closed"];
  if (method === "GET") {
    if (!person) return json([]);
    if (endpoint === "voting_policies") return json(data.policies.slice(0, 1));
    return json(
      data.proposals
        .filter(
          (p) => founder || p.author === person.id || active.includes(p.state),
        )
        .filter((p) => !query?.has("passed") || p.passed)
        .map(({ weights, ballots, ...p }) => p),
    );
  }
  if (!person) return reject("Active membership required");
  if (endpoint === "set_voting_policy") {
    const { expected, model, days, quorum, threshold, changes } = body;
    if (
      !founder ||
      expected !== data.policies[0].version ||
      !["linear", "earned", "equal", "sqrt"].includes(model) ||
      !Number.isInteger(days) ||
      days < 1 ||
      days > 365 ||
      !(quorum >= 0 && quorum <= 100) ||
      !(threshold >= 0 && threshold < 100) ||
      typeof changes !== "boolean"
    )
      return reject("Invalid voting policy");
    const version = expected + 1;
    data.policies.unshift({ version, model, days, quorum, threshold, changes });
    return commit(version);
  }
  if (endpoint === "propose") {
    const { proposal_id: id, submit } = body;
    const fields = {};
    for (const [name, max] of Object.entries({
      title: 120,
      category: 60,
      description: 4000,
      rationale: 2000,
    })) {
      if (
        typeof body[name] !== "string" ||
        (name === "title" && !body[name].trim()) ||
        body[name].length > max
      )
        return reject("Complete the proposal fields");
      fields[name] = body[name].trim();
    }
    if (
      !key.test(id) ||
      typeof submit !== "boolean" ||
      (row &&
        (row.author !== person.id || !["draft", "clarify"].includes(row.state)))
    )
      return reject("Proposal locked");
    const update = {
      ...fields,
      state: submit ? "submitted" : "draft",
      submitted_at: time(),
    };
    if (row) Object.assign(row, update);
    else
      data.proposals.unshift({
        id,
        author: person.id,
        voting_policies: { ...data.policies[0] },
        ...update,
      });
    if (submit) notify(state, people[0].id, "submitted", id);
    return commit(id);
  }
  if (!row) return reject("Proposal unavailable");
  if (endpoint === "review_proposal") {
    const { decision, why } = body;
    if (
      !founder ||
      !(
        (row.state === "submitted" &&
          ["published", "clarify", "rejected", "voting"].includes(decision)) ||
        (row.state === "published" && decision === "voting")
      )
    )
      return reject("Invalid proposal decision");
    if (["clarify", "rejected"].includes(decision) && !why?.trim())
      return reject("Review reason required");
    if (decision === "voting") {
      const rule = row.voting_policies;
      const live = state.versions.find(
        (version) => version.state === "published",
      )?.data;
      if (
        ["equal", "sqrt"].includes(rule.model) &&
        !["invite", "approval"].includes(live?.registration_mode ?? "approval")
      )
        return reject("Manual admissions required");
      row.weights = Object.fromEntries(
        people.map((p) => {
          const balance = balanceUnits(state, p) / 1000;
          const weight =
            rule.model === "earned"
              ? earnedUnits(state, p) / 1000
              : rule.model === "equal"
                ? 1
                : rule.model === "sqrt"
                  ? Number(Math.sqrt(balance).toFixed(9))
                  : balance;
          return [p.id, weight];
        }),
      );
      row.ballots = {};
      row.deadline = new Date(Date.now() + rule.days * day).toISOString();
    }
    row.state = decision;
    row.reason = why ?? row.reason;
    const at = new Date().toISOString();
    if (decision === "published") row.published_at = at;
    if (decision === "voting") {
      row.opened_at = at;
      for (const member of people)
        notify(state, member.id, "voting", row.id, at);
    } else notify(state, row.author, decision, row.id, at);
    return commit(null);
  }
  if (endpoint === "track_decision") {
    const { stage, why } = body;
    if (
      !founder ||
      !row.passed ||
      ![
        "awaiting",
        "planned",
        "progress",
        "implemented",
        "infeasible",
      ].includes(stage) ||
      (stage === "infeasible" && !why?.trim())
    )
      return reject("Invalid implementation update");
    row.implementation = stage;
    row.implementation_note = why;
    return commit(null);
  }
  if (!["voting", "closed"].includes(row.state))
    return reject("Voting unavailable");
  if (endpoint === "tally") return json(tally(row, person.id));
  const expired = Date.now() >= Date.parse(row.deadline);
  if (row.state !== "voting") return reject("Voting closed");
  if (endpoint === "close_vote") {
    if (!expired) return reject("Voting deadline has not passed");
    row.passed = tally(row, person.id).passed;
    row.state = "closed";
    if (row.passed) row.implementation = "awaiting";
    for (const member of people) notify(state, member.id, "voteClosed", row.id);
    return commit(null);
  }
  if (
    expired ||
    !(row.weights[person.id] > 0) ||
    typeof body.choice !== "boolean" ||
    (person.id in row.ballots && !row.voting_policies.changes)
  )
    return reject("Vote unavailable");
  row.ballots[person.id] = body.choice;
  return commit(null);
}
