import { trusted } from "./trust.mjs";
import { notify } from "./notifications.mjs";
import { currentCurrency, promoteDraft } from "./catalog.mjs";
import { isDeepStrictEqual } from "node:util";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";
import { demoCurrency, demoProfile } from "./seed.mjs";

const seedId = "d1000000-0000-4000-8000-000000000001";
const proofPath = (id) => COMMUNITY + "/" + id + ".jpg";
const now = () => new Date().toISOString();
const requiredFields = ["formula", "measurements", "assumptions", "references"];
const hasText = (text, max = 2000) =>
  typeof text === "string" && !!text.trim() && text.length <= max;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const locallySaved = (state, save, json, value) => {
  save(state);
  return json(value);
};

export function discoveryState(state) {
  return (state.discovery ??= {
    intake: { version: 1, enabled: true, daily_limit: 5 },
    participation: {
      version: 1,
      estimates: true,
      questions: true,
      notices: true,
      daily_limit: 12,
    },
    rewards: {
      version: 1,
      cap: 500,
      rounding: "nearest",
      daily: 1000,
      weekly: 3000,
    },
    rows: [
      {
        id: seedId,
        contributor: "daniel",
        photo_key: "drying-rack",
        proof: proofPath(seedId),
        description:
          "ייבוש כלי גינה על מתלה ללא מאוורר / Air-dried garden tools on a rack with the fan off.",
        submitted_at: "2026-12-18T12:00:00Z",
        share_members: true,
        share_guests: false,
        discovery_publications: {
          approved: true,
          reason: "תמונת הדגמה / Synthetic demo photo",
        },
        memberships: { profiles: { display_name: "דניאל תמר" } },
        details: {},
        currency_rates: demoCurrency,
      },
    ],
    assessments: [
      {
        id: "d2000000-0000-4000-8000-000000000001",
        photo_key: "drying-rack",
        assessor: "yael",
        kind: "question",
        joules: null,
        created_at: "2026-12-18T13:00:00Z",
        evidence: {
          question:
            "כמה זמן המאוורר היה פועל? / How long would the fan have run?",
        },
      },
      {
        id: "d2000000-0000-4000-8000-000000000002",
        photo_key: "drying-rack",
        assessor: "amir",
        kind: "estimate",
        joules: "27000",
        created_at: "2026-12-18T13:10:00Z",
        evidence: {
          formula: "15 W × 1800 s",
          measurements: "חצי שעה / Half an hour",
          assumptions:
            "המאוורר כבוי לכל התקופה / Fan off for the whole interval",
          references: "מד וואט מדומה / Synthetic watt-meter reading",
        },
      },
    ],
  });
}

function visible(row, person) {
  return (
    row.share_members &&
    row.discovery_publications?.approved &&
    !row.discovery_withdrawals &&
    (person || row.share_guests)
  );
}

export function discoveryPhotos(state, person) {
  return discoveryState(state)
    .rows.filter((row) => visible(row, person))
    .map((row) => ({
      key: row.photo_key,
      submitted: row.submitted_at,
      ...(person
        ? {
            name: row.memberships.profiles.display_name,
            profile: demoProfile(row.contributor),
          }
        : {}),
      assessment: row.discovery_energy?.outcome ?? "pending",
      joules: row.discovery_energy?.joules ?? null,
      points: row.discovery_energy?.points ?? null,
    }));
}

export function discoveryCredits(state) {
  return discoveryState(state)
    .rows.filter((row) => row.discovery_energy?.outcome === "approved")
    .map((row) => ({
      id: "discovery:" + row.id,
      contributor: row.contributor,
      points: Number(row.discovery_energy.points),
      approved_j: Number(row.discovery_energy.joules),
      boundary: row.discovery_energy.boundary,
      version: row.discovery_energy.policy,
      reviewed_at: row.discovery_energy.reviewed_at,
    }));
}

function quote(row, policy, body, person) {
  const energy = Number(body.energy);
  if (
    body.expected !== policy.version ||
    body.energy == null ||
    body.energy === "" ||
    !Number.isFinite(energy) ||
    energy < 0 ||
    energy > 1e18
  )
    throw Error("Invalid demo energy or stale reward policy");
  const value = (energy / row.currency_rates.rate) * 1000;
  return String(
    row.contributor === person.id
      ? 0
      : row.currency_rates.fixed ?? Math.min(
          policy.cap,
          (policy.rounding === "down" ? Math.floor(value) : Math.round(value)) /
            1000,
        ),
  );
}

export function discoveryApi({
  path,
  method,
  query,
  person,
  body,
  state,
  save,
  json,
  image,
  seedImage,
}) {
  const founder = person?.role === "founder";
  const rpc = (name) => method === "POST" && path === "/rest/v1/rpc/" + name;
  const table = (name) => method === "GET" && path === "/rest/v1/" + name;
  const deny = () => json({ message: "Demo discovery unavailable" }, 403);
  const data = discoveryState(state);
  const { rows, assessments } = data;
  const persist = (value) => locallySaved(state, save, json, value);
  const row = rows.find(
    (item) => item.id === body.event_id || item.photo_key === body.photo,
  );
  const upload = state.uploads?.[proofPath(body.request_id)];
  if (path === "/functions/v1/photo") {
    const shared = rows.find((item) => item.photo_key === body.key);
    if (!shared) return false;
    if (!visible(shared, person)) return deny();
    return image(
      shared.id === seedId
        ? seedImage("drying-rack")
        : Buffer.from(state.uploads[shared.proof].jpeg, "base64"),
    );
  }
  if (
    method === "GET" &&
    path === "/storage/v1/object/jawl-proof/" + proofPath(seedId)
  )
    return founder || person?.id === "daniel"
      ? image(seedImage("drying-rack"), "image/jpeg")
      : deny();

  if (table("discovery_energy")) {
    return json(
      founder
        ? page(
            rows
              .filter(
                (row) =>
                  row.discovery_energy?.outcome === "approved" &&
                  !state.promotions?.[row.id],
              )
              .map((row) => ({
                ...row.discovery_energy,
                discovery: row.id,
                calculation: row.decision?.calculation ?? {},
              }))
              .sort((a, b) => b.reviewed_at.localeCompare(a.reviewed_at)),
            query,
          )
        : [],
    );
  }
  if (rpc("promote_discovery")) {
    if (!founder || !row) return deny();
    return persist(promoteDraft(state, row, body));
  }
  if (table("discovery_policies")) return json(person ? [data.intake] : []);
  if (table("assessment_policies"))
    return json(person ? [data.participation] : []);
  if (table("discovery_rewards")) return json(founder ? [data.rewards] : []);
  if (
    rpc("set_discovery_policy") ||
    rpc("set_assessment_policy") ||
    rpc("set_discovery_rewards")
  ) {
    if (!founder) return deny();
    const key = rpc("set_discovery_policy")
      ? "intake"
      : rpc("set_assessment_policy")
        ? "participation"
        : "rewards";
    if (body.expected !== data[key].version) throw Error("Stale demo policy");
    let terms;
    if (key === "rewards") {
      const [cap, daily, weekly] = ["cap", "daily", "weekly"].map((k) =>
        Number(body[k]),
      );
      if (
        ![cap, daily, weekly].every(
          (n) => Number.isFinite(n) && n > 0 && n <= 1e12,
        ) ||
        cap > daily ||
        daily > weekly ||
        !["down", "nearest"].includes(body.rounding)
      )
        throw Error("Invalid demo limits");
      terms = { cap, daily, weekly, rounding: body.rounding };
    } else {
      if (
        !Number.isInteger(body.daily_limit) ||
        body.daily_limit < 1 ||
        body.daily_limit > 1000
      )
        throw Error("Invalid demo daily limit");
      terms =
        key === "intake"
          ? { enabled: body.enabled === true, daily_limit: body.daily_limit }
          : {
              estimates: body.estimates === true,
              questions: body.questions === true,
              notices: body.notices === true,
              daily_limit: body.daily_limit,
            };
    }
    data[key] = { version: body.expected + 1, ...terms };
    return persist(data[key].version);
  }
  if (table("discoveries")) {
    let result = rows.filter(
      (item) => founder || item.contributor === person?.id,
    );
    const contributor = query.get("contributor");
    if (contributor)
      result = result.filter(
        (item) => contributor === "eq." + item.contributor,
      );
    if (query.get("share_members") === "eq.true")
      result = result.filter((item) => item.share_members);
    for (const key of [
      "discovery_publications",
      "discovery_withdrawals",
      "discovery_energy",
    ]) {
      const filter = query.get(key);
      if (filter === "is.null") result = result.filter((item) => !item[key]);
      if (filter === "not.is.null") result = result.filter((item) => item[key]);
    }
    const outcome = query.get("discovery_energy.outcome");
    if (outcome)
      result = result.filter(
        (item) => outcome === "eq." + item.discovery_energy?.outcome,
      );
    if (query.get("order")?.startsWith("submitted_at.asc")) result.reverse();
    return json(page(result, query));
  }
  if (rpc("submit_discovery")) {
    if (
      !person ||
      !uuid.test(body.request_id) ||
      !upload?.verified ||
      upload.owner !== person.id
    )
      return deny();
    if (rows.some((item) => item.id === body.request_id))
      return json(body.request_id);
    if (state.reports?.some((item) => item.id === body.request_id))
      throw Error("Proof already submitted");
    if (!data.intake.enabled) throw Error("discovery disabled");
    if (
      countToday(rows, "contributor", person.id, "submitted_at") >=
      data.intake.daily_limit
    )
      throw Error("daily discovery limit");
    if (
      !hasText(body.description) ||
      (body.share_guests && !body.share_members)
    )
      throw Error("Invalid discovery details");
    rows.unshift({
      id: body.request_id,
      photo_key: body.request_id,
      proof: proofPath(body.request_id),
      contributor: person.id,
      description: body.description,
      submitted_at: now(),
      share_members: body.share_members === true,
      share_guests: body.share_guests === true,
      memberships: { profiles: { display_name: person.he } },
      details: {},
      currency_rates: { ...currentCurrency(state) },
    });
    if (body.share_members && trusted(state, person.id, "photo")) {
      rows[0].discovery_publications = {
        approved: true,
        reason: "automatic",
        trust_version: 1,
        decided_at: rows[0].submitted_at,
      };
      notify(
        state,
        person.id,
        "discoveryShared",
        body.request_id,
        rows[0].submitted_at,
      );
    }
    return persist(body.request_id);
  }
  if (rpc("review_discovery_photo")) {
    if (
      !founder ||
      !row?.share_members ||
      row.discovery_withdrawals ||
      row.discovery_publications
    )
      return deny();
    if (!hasText(body.why, 500) || typeof body.approve !== "boolean")
      throw Error("Photo review reason required");
    row.discovery_publications = {
      approved: body.approve,
      reason: body.why,
      decided_at: now(),
    };
    notify(
      state,
      row.contributor,
      body.approve ? "discoveryShared" : "discoveryDeclined",
      row.id,
      row.discovery_publications.decided_at,
    );
    return persist(null);
  }
  if (rpc("withdraw_discovery")) {
    if (!row || row.contributor !== person?.id) return deny();
    row.discovery_withdrawals ??= { withdrawn_at: now() };
    return persist(null);
  }
  if (table("energy_assessments")) {
    const photo = query.get("photo_key")?.slice(3);
    const item = rows.find((candidate) => candidate.photo_key === photo);
    if (!person) return json([]);
    if (!item && founder && !photo) return json(page(assessments, query));
    if (!item) return json([]);
    return json(
      page(
        assessments
          .filter(
            (entry) =>
              entry.photo_key === photo &&
              (founder || !entry.assessment_moderation?.[0]?.hidden) &&
              (founder ||
                item.contributor === person.id ||
                (visible(item, person) && entry.assessor === person.id)),
          )
          .map((entry) => {
            if (founder) return entry;
            const { assessment_moderation, ...shared } = entry;
            return shared;
          }),
        query,
      ),
    );
  }
  if (rpc("submit_assessment") || rpc("revise_assessment")) {
    const prior =
      rpc("revise_assessment") &&
      assessments.find((entry) => entry.id === body.a);
    const item = prior
      ? rows.find((candidate) => candidate.photo_key === prior.photo_key)
      : row;
    const kind = prior ? "estimate" : body.kind;
    if (rpc("revise_assessment") && !prior) return deny();
    if (
      !person ||
      !item ||
      !visible(item, person) ||
      item.discovery_energy ||
      !uuid.test(body.request_id)
    )
      return deny();
    const existing = assessments.find((entry) => entry.id === body.request_id);
    if (existing)
      return existing.assessor === person.id &&
        existing.photo_key === item.photo_key
        ? json(existing.id)
        : deny();
    if (
      prior &&
      (prior.assessor !== person.id ||
        prior.kind !== "estimate" ||
        prior.next ||
        prior.assessment_moderation?.[0]?.hidden)
    )
      return deny();
    if (
      countToday(assessments, "assessor", person.id, "created_at") >=
      data.participation.daily_limit
    )
      throw Error("Daily assessment limit");
    const evidence = body.evidence ?? {};
    if (kind === "estimate" && data.participation.estimates) {
      if (
        !requiredFields.every((key) => hasText(evidence[key])) ||
        body.joules == null ||
        body.joules === "" ||
        !Number.isFinite(Number(body.joules)) ||
        Number(body.joules) <= 0 ||
        Number(body.joules) > 1e18
      )
        throw Error("Invalid demo assessment");
    } else if (!(
      kind === "question" &&
      data.participation.questions &&
      hasText(evidence.question)
    ))
      return deny();
    const entry = {
      id: body.request_id,
      kind,
      assessor: person.id,
      photo_key: item.photo_key,
      evidence,
      joules: kind === "estimate" ? String(Number(body.joules)) : null,
      created_at: now(),
    };
    if (prior) {
      prior.next = { successor: entry.id };
      entry.prior = { previous: prior.id };
    }
    assessments.unshift(entry);
    if (data.participation.notices) {
      const kindLabel = kind === "estimate" ? "newAssessment" : "newQuestion";
      if (item.contributor !== person.id)
        notify(state, item.contributor, kindLabel, entry.id, entry.created_at);
      if (!founder) notify(state, "noa", kindLabel, entry.id, entry.created_at);
    }
    return persist(entry.id);
  }
  if (rpc("answer_assessment") || rpc("moderate_assessment")) {
    const entry = assessments.find((candidate) => candidate.id === body.a);
    const item = rows.find(
      (candidate) => candidate.photo_key === entry?.photo_key,
    );
    if (!entry || !item) return deny();
    if (rpc("moderate_assessment")) {
      if (!founder || !hasText(body.why, 500) || typeof body.hide !== "boolean")
        return deny();
      const history = (entry.assessment_moderation ??= []);
      if (body.expected !== (history[0]?.version ?? 0))
        throw Error("Stale moderation version");
      history.unshift({
        version: body.expected + 1,
        hidden: body.hide,
        reason: body.why,
      });
      return persist(body.expected + 1);
    }
    if (
      !person ||
      item.contributor !== person.id ||
      item.discovery_energy ||
      !visible(item, person) ||
      entry.kind !== "question" ||
      entry.assessment_answers ||
      entry.assessment_moderation?.[0]?.hidden ||
      !hasText(body.body)
    )
      return deny();
    entry.assessment_answers = { answer: body.body, created_at: now() };
    if (data.participation.notices)
      notify(
        state,
        entry.assessor,
        "assessmentAnswered",
        entry.id,
        entry.assessment_answers.created_at,
      );
    return persist(null);
  }
  if (rpc("discovery_quote") || rpc("decide_energy")) {
    if (!founder || !row) return deny();
    const { event_id, c, ...decision } = body;
    if (row.discovery_energy) {
      return rpc("decide_energy") && isDeepStrictEqual(row.decision, decision)
        ? json(row.discovery_energy.points)
        : deny();
    }
    if (rpc("discovery_quote"))
      return json(quote(row, data.rewards, body, person));
    if (
      !hasText(body.why) ||
      !["approved", "rejected", "undetermined"].includes(body.decision) ||
      !Array.isArray(body.sources) ||
      new Set(body.sources).size !== body.sources.length ||
      !body.sources.every((id) =>
        assessments.some(
          (entry) =>
            entry.id === id &&
            entry.kind === "estimate" &&
            !entry.assessment_moderation?.[0]?.hidden &&
            entry.photo_key === row.photo_key,
        ),
      )
    )
      throw Error("Invalid demo review");
    const energy = {
      outcome: body.decision,
      why: body.why,
      reviewed_at: now(),
      points: null,
      joules: null,
    };
    if (body.decision === "approved") {
      if (
        !requiredFields.every((key) => hasText(body.calculation?.[key])) ||
        !["electricity", "transport", "thermal"].includes(body.boundary)
      )
        throw Error("Calculation evidence required");
      const points = quote(row, data.rewards, body, person);
      if (
        body.expected_points == null ||
        Number(body.expected_points) !== Number(points)
      )
        throw Error("Confirm exact reward");
      const credits = discoveryCredits(state).filter(
        (credit) => credit.contributor === row.contributor,
      );
      const stamp = new Date(energy.reviewed_at);
      stamp.setUTCHours(0, 0, 0, 0);
      const day = stamp.toISOString();
      stamp.setUTCDate(stamp.getUTCDate() - ((stamp.getUTCDay() + 6) % 7));
      const week = stamp.toISOString();
      if (
        [
          ["daily", day],
          ["weekly", week],
        ].some(
          ([key, start]) =>
            credits
              .filter((credit) => credit.reviewed_at >= start)
              .reduce((sum, credit) => sum + credit.points, Number(points)) >
            data.rewards[key],
        )
      )
        throw Error("discovery reward limit");
      Object.assign(energy, {
        joules: String(Number(body.energy)),
        points,
        boundary: body.boundary,
        policy: body.expected,
      });
    }
    row.decision = decision;
    row.discovery_energy = energy;
    notify(
      state,
      row.contributor,
      "energyDecision",
      row.id,
      energy.reviewed_at,
    );
    return persist(energy.points);
  }
  return false;
}

function countToday(rows, owner, id, date) {
  return rows.filter(
    (row) => row[owner] === id && row[date].slice(0, 10) === now().slice(0, 10),
  ).length;
}

function page(rows, query) {
  const offset = Number(query.get("offset") ?? 0);
  return rows.slice(offset, offset + Number(query.get("limit") ?? 25));
}
