import { notify } from "./notifications.mjs";
import { people } from "./seed.mjs";
import { starterAction } from "./catalog.mjs";
import { discoveryCredits } from "./discovery.mjs";

export const demoAsset = "demo-energy";
const requestId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const historical = [
  {
    id: "opening-1",
    from: "amir",
    to: "yael",
    units: 6000,
    created_at: "2026-12-18T15:00:00Z",
  },
  {
    id: "opening-2",
    from: "lior",
    to: "yael",
    units: 3000,
    created_at: "2026-12-18T15:15:00Z",
  },
];

export function correctionUnits(state, person) {
  return (state.corrections ?? [])
    .filter((row) => row.contributor === person.id)
    .reduce((sum, row) => sum + row.units, 0);
}
export function earnedUnits(state, person) {
  return (
    [
      ...(state.reports ?? []).filter((row) => row.status === "approved"),
      ...discoveryCredits(state),
    ]
      .filter((row) => row.contributor === person.id)
      .reduce(
        (units, row) => units + Math.round(row.points * 1000),
        ({ yael: 36, amir: 36, lior: 18, maya: 9 }[person.id] ?? 0) * 1000,
      ) - correctionUnits(state, person)
  );
}

export function balanceUnits(state, person) {
  const rewards = [
    ...(state.reports ?? []).filter((row) => row.status === "approved"),
    ...discoveryCredits(state),
  ];
  return (
    rewards
      .filter((row) => row.contributor === person.id)
      .reduce(
        (units, row) => units + Math.round(row.points * 1000),
        person.balance * 1000,
      ) +
    (state.transfers ?? []).reduce(
      (units, row) =>
        units +
        (row.to === person.id
          ? row.units
          : row.from === person.id
            ? -row.units
            : 0),
      0,
    ) -
    correctionUnits(state, person)
  );
}

const both = (id) => {
  const peer = people.find((p) => p.id === id);
  return { he: peer.he, en: peer.en };
};
const spiral = (row) =>
  !row.share || row.removed || row.state === "cancelled"
    ? undefined
    : row.shown === undefined
      ? "waiting"
      : row.shown
        ? "shown"
        : "declined";
/** 0068: what arrived first leaves first and keeps its origin. */
function sources(state, entry) {
  const held = {};
  const give = (id, name, units) => {
    if (units > 0) (held[id] ??= []).push({ name, units });
  };
  for (const p of people)
    give(p.id, starterAction.definition.name, p.balance * 1000);
  const events = [
    ...(state.reports ?? [])
      .filter((r) => r.status === "approved" && r.points > 0)
      .map((r) => ({
        at: r.reviewed_at,
        run: () =>
          give(
            r.contributor,
            r.action_versions?.definition.name,
            Math.round(r.points * 1000),
          ),
      })),
    ...(state.transfers ?? []).map((row) => ({
      at: row.paid_at ?? row.created_at,
      run: () => {
        const moved = new Map();
        let rest = row.units;
        while (rest > 0 && held[row.from]?.length) {
          const part = held[row.from][0];
          const used = Math.min(rest, part.units);
          rest -= used;
          part.units -= used;
          if (!part.units) held[row.from].shift();
          give(row.to, part.name, used);
          moved.set(part.name, (moved.get(part.name) ?? 0) + used);
        }
        return row === entry && moved;
      },
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  for (const event of events) {
    const moved = event.run();
    if (moved)
      return [...moved]
        .filter(([name]) => name)
        .map(([name, units]) => ({ name, amount: String(units / 1000) }));
  }
}

/** What one side sees. A member who paid for someone else learns neither name. */
function transferView(row, person) {
  const sender = row.sender ?? row.from;
  const side = person.id === sender || person.id === row.to;
  return JSON.parse(
    JSON.stringify({
      transfer: row.request,
      counterparty: side
        ? both(person.id === sender ? row.to : sender)
        : undefined,
      reason: row.reason,
      photo: side && !row.removed ? row.photo : undefined,
      paidFor: !side || undefined,
      spiral: person.id === sender ? spiral(row) : undefined,
    }),
  );
}
export function transferActivity(state, person) {
  return [...historical, ...(state.transfers ?? [])]
    .filter((row) => row.from === person.id || row.to === person.id)
    .map((row) => ({
      id: row.id,
      symbol: "JAwL",
      type: "transfer",
      incoming: row.to === person.id,
      amount: String(row.units / 1000),
      created_at: row.paid_at ?? row.created_at,
      ...transferView(row, person),
      sources: sources(state, row),
    }));
}
/** Open promises of both sides, and those another member paid for the caller. */
export function promises(state, person) {
  const rows = [
    ...(state.pledges ?? []).filter((row) =>
      [row.sender, row.to].includes(person.id),
    ),
    ...(state.transfers ?? []).filter(
      (row) => row.sender === person.id && row.from !== person.id,
    ),
  ];
  return rows
    .map((row) => ({
      id: row.request,
      symbol: "JAwL",
      incoming: row.to === person.id,
      amount: String(row.units / 1000),
      created_at: row.created_at,
      state: row.id ? "paid" : "open",
      ...transferView(row, person),
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
const shared = (state) =>
  [...(state.transfers ?? []), ...(state.pledges ?? [])].filter(
    (row) => spiral(row) === "shown",
  );
/** Members only, and never a name. */
export function transferPhotos(state, person) {
  if (!person) return [];
  return shared(state).map((row) => ({
    key: row.request,
    transfer: true,
    submitted: row.created_at,
    reason: row.reason ?? null,
    conditional: !row.id,
    amount: row.id ? null : String(row.units / 1000),
    mine: [row.sender ?? row.from, row.to].includes(person.id),
  }));
}

function pay(state, row, payer) {
  const transfers = (state.transfers ??= []);
  state.pledges = (state.pledges ?? []).filter((x) => x !== row);
  const paid = {
    ...row,
    id: "demo-transfer-" + (transfers.length + 1),
    from: payer,
    paid_at: new Date().toISOString(),
  };
  transfers.push(paid);
  notify(state, row.to, "transfer", paid.id, paid.paid_at);
  return paid.id;
}
/** The oldest promise first and each one whole. */
function settle(state) {
  let changed = false;
  for (let again = true; again; ) {
    again = false;
    for (const person of people) {
      const row = state.pledges?.find((x) => x.sender === person.id);
      if (!row || balanceUnits(state, person) < row.units) continue;
      notify(state, person.id, "pledgePaid", pay(state, row, person.id));
      again = changed = true;
    }
  }
  return changed;
}

const bucket = "/storage/v1/object/jawl-proof/";
const photoOf = (id) => "00000000-0000-0000-0000-000000000001/" + id + ".jpg";

// Simulated only. The real checks are in supabase/migrations/0067_transfer_note.sql.
export function walletApi({
  path,
  method,
  query,
  person,
  body,
  state,
  json,
  save,
  image,
}) {
  if (settle(state)) save(state);
  const all = [...(state.transfers ?? []), ...(state.pledges ?? [])];
  const founder = person?.role === "founder";
  if (method === "GET" && path.startsWith(bucket)) {
    const photo = path.slice(bucket.length);
    const row = all.find((x) => x.photo === photo && !x.removed);
    if (
      !row ||
      !person ||
      (!founder && ![row.sender ?? row.from, row.to].includes(person.id))
    )
      return false;
    return image(
      Buffer.from(state.uploads[photo].jpeg, "base64"),
      "image/jpeg",
    );
  }
  if (method === "GET" && path === "/rest/v1/transfers") {
    const id = query?.get("id")?.replace("eq.", "");
    const rows = (founder ? all : [])
      .filter((row) => spiral(row) === "waiting")
      .map((row) => ({
        id: row.request,
        reason: row.reason ?? null,
        photo: row.photo,
        submitted_at: row.created_at,
      }))
      .filter((row) => !id || row.id === id);
    return json(rows, 200, {
      "Content-Range": rows.length
        ? `0-${rows.length - 1}/${rows.length}`
        : "*/0",
    });
  }
  const endpoint = path.split("/").at(-1);
  if (
    method === "POST" &&
    path === "/functions/v1/photo" &&
    person &&
    shared(state).some((row) => row.request === body.key)
  )
    return image(Buffer.from(state.uploads[photoOf(body.key)].jpeg, "base64"));
  if (
    method !== "POST" ||
    path !== "/rest/v1/rpc/" + endpoint ||
    ![
      "find_recipient",
      "transfer",
      "remove_transfer_photo",
      "review_transfer_photo",
      "pay_pledge",
      "cancel_pledge",
    ].includes(endpoint)
  )
    return false;
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return reject("Active membership required");
  const named = all.find((x) => x.request === body.p);
  const own = named && (named.sender ?? named.from) === person.id;
  const done = (value = null) => {
    save(state);
    return json(value);
  };
  if (endpoint === "remove_transfer_photo") {
    if (!own || !named.photo) return reject("unavailable");
    named.removed = true;
    return done();
  }
  if (endpoint === "review_transfer_photo") {
    if (!founder) return reject("founder with MFA required");
    if (!named || spiral(named) !== "waiting") return reject("invalid review");
    named.shown = body.approve;
    return done();
  }
  if (endpoint === "cancel_pledge") {
    if (!own || named.id) return reject("transfer closed");
    state.pledges = state.pledges.filter((x) => x !== named);
    return done();
  }
  if (endpoint === "pay_pledge") {
    if (
      !named ||
      named.to === person.id ||
      !(own || shared(state).includes(named))
    )
      return reject("unavailable");
    if (named.id) return reject("transfer closed");
    if (balanceUnits(state, person) < named.units)
      return reject("insufficient balance");
    const receipt = pay(state, named, person.id);
    if (!own) notify(state, named.sender, "pledgePaid", receipt);
    return done(receipt);
  }
  if (path.endsWith("/find_recipient")) {
    const query = String(body.username_query ?? "")
      .trim()
      .toLocaleLowerCase();
    if (query.length < 3 || query.length > 40) return json([]);
    const now = new Date();
    const windows = (state.recipientSearchWindows ??= {});
    for (const [kind, bucket, cap] of [
      ["minute", now.toISOString().slice(0, 16), 20],
      ["day", now.toISOString().slice(0, 10), 100],
    ]) {
      if ((windows[`${person.id}:${kind}:${bucket}`] ?? 0) >= cap)
        return reject("recipient search limit");
    }
    for (const [kind, bucket] of [
      ["minute", now.toISOString().slice(0, 16)],
      ["day", now.toISOString().slice(0, 10)],
    ]) {
      const key = `${person.id}:${kind}:${bucket}`;
      windows[key] = (windows[key] ?? 0) + 1;
    }
    save(state);
    const matches = people
      .filter(
        (p) =>
          p.id !== person.id &&
          (p.profile.username.toLocaleLowerCase().includes(query) ||
            p.profile.display_name.toLocaleLowerCase().includes(query)),
      )
      .sort((a, b) => {
        const rank = (p) =>
          p.profile.username.toLocaleLowerCase() === query
            ? 0
            : p.profile.display_name.toLocaleLowerCase() === query
              ? 1
              : p.profile.username.toLocaleLowerCase().startsWith(query)
                ? 2
                : 3;
        return (
          rank(a) - rank(b) ||
          a.profile.display_name.localeCompare(b.profile.display_name)
        );
      })
      .slice(0, 5)
      .map((p) => ({ profile_id: p.id, ...p.profile }));
    return json(matches);
  }
  const target = people.find(
    (p) => p.id === body.recipient && p.id !== person.id,
  );
  const amount = String(body.amt ?? "");
  if (
    !target ||
    body.a !== demoAsset ||
    !requestId.test(body.request_id) ||
    !/^\d{1,10}(\.\d{1,3})?$/.test(amount)
  )
    return reject("Invalid demo transfer");
  const reason = body.reason?.trim() || undefined;
  const photo = body.with_photo ? photoOf(body.request_id) : undefined;
  if (!reason && !photo) return reject("reason or photo required");
  if (reason?.length > 200) return reject("reason too long");
  const [whole, fraction = ""] = amount.split(".");
  const units = Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
  if (units <= 0) return reject("Invalid transfer amount");
  const prior = all.find((row) => row.request === body.request_id);
  if (prior)
    return (prior.sender ?? prior.from) === person.id &&
      prior.to === target.id &&
      prior.units === units &&
      prior.reason === reason &&
      prior.photo === photo
      ? json(prior.id ?? null)
      : reject("Transfer request already used");
  const enough = balanceUnits(state, person) >= units;
  if (!enough && !body.conditional) return reject("Insufficient balance");
  const upload = state.uploads?.[photo];
  if (photo && (!upload?.verified || upload.owner !== person.id))
    return reject("proof unavailable");
  const pledges = (state.pledges ??= []);
  if (!enough && pledges.filter((x) => x.sender === person.id).length >= 3)
    return reject("open transfer limit");
  const row = {
    request: body.request_id,
    sender: person.id,
    to: target.id,
    units,
    created_at: new Date().toISOString(),
    ...(reason && { reason }),
    ...(photo && { photo, share: body.share === true }),
    ...(photo && body.share && founder && { shown: true }),
  };
  if (enough) return done(pay(state, row, person.id));
  pledges.push(row);
  return done();
}
