import { notify } from "./notifications.mjs";
import { people } from "./seed.mjs";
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

export function transferActivity(state, person) {
  return [...historical, ...(state.transfers ?? [])]
    .filter((row) => row.from === person.id || row.to === person.id)
    .map((row) => {
      const incoming = row.to === person.id;
      const peer = people.find((p) => p.id === (incoming ? row.from : row.to));
      return {
        id: row.id,
        symbol: "JAwL",
        type: "transfer",
        incoming,
        amount: String(row.units / 1000),
        created_at: row.created_at,
        counterparty: { he: peer.he, en: peer.en },
        ...(row.reason && { reason: row.reason }),
        ...(row.photo && !row.removed && { photo: row.photo }),
      };
    });
}

const bucket = "/storage/v1/object/jawl-proof/";
const photoOf = (id) =>
  "00000000-0000-0000-0000-000000000001/" + id + ".jpg";

// Simulated only. The real checks are in supabase/migrations/0067_transfer_note.sql.
export function walletApi({
  path,
  method,
  person,
  body,
  state,
  json,
  save,
  image,
}) {
  if (method === "GET" && path.startsWith(bucket)) {
    const photo = path.slice(bucket.length);
    const row = state.transfers?.find((x) => x.photo === photo && !x.removed);
    if (
      !row ||
      !person ||
      (person.role !== "founder" && ![row.from, row.to].includes(person.id))
    )
      return false;
    return image(Buffer.from(state.uploads[photo].jpeg, "base64"), "image/jpeg");
  }
  const endpoint = path.split("/").at(-1);
  if (
    method !== "POST" ||
    path !== "/rest/v1/rpc/" + endpoint ||
    !["find_recipient", "transfer", "remove_transfer_photo"].includes(endpoint)
  )
    return false;
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return reject("Active membership required");
  if (endpoint === "remove_transfer_photo") {
    const row = state.transfers?.find(
      (x) => x.id === body.p && x.from === person.id && x.photo,
    );
    if (!row) return reject("unavailable");
    row.removed = true;
    save(state);
    return json(null);
  }
  if (path.endsWith("/find_recipient")) {
    const query = String(body.username_query ?? "").trim().toLocaleLowerCase();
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
      .filter((p) => p.id !== person.id &&
        (p.profile.username.toLocaleLowerCase().includes(query) ||
          p.profile.display_name.toLocaleLowerCase().includes(query)))
      .sort((a, b) => {
        const rank = (p) => p.profile.username.toLocaleLowerCase() === query ? 0
          : p.profile.display_name.toLocaleLowerCase() === query ? 1
            : p.profile.username.toLocaleLowerCase().startsWith(query) ? 2 : 3;
        return rank(a) - rank(b) || a.profile.display_name.localeCompare(b.profile.display_name);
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
  const transfers = (state.transfers ??= []);
  const prior = transfers.find(
    (row) => row.request === body.request_id && row.from === person.id,
  );
  if (prior)
    return prior.to === target.id &&
      prior.units === units &&
      prior.reason === reason &&
      prior.photo === photo
      ? json(prior.id)
      : reject("Transfer request already used");
  if (balanceUnits(state, person) < units)
    return reject("Insufficient balance");
  const upload = state.uploads?.[photo];
  if (photo && (!upload?.verified || upload.owner !== person.id))
    return reject("proof unavailable");
  const row = {
    id: "demo-transfer-" + (transfers.length + 1),
    from: person.id,
    to: target.id,
    units,
    request: body.request_id,
    created_at: new Date().toISOString(),
    ...(reason && { reason }),
    ...(photo && { photo }),
  };
  transfers.push(row);
  notify(state, target.id, "transfer", row.id, row.created_at);
  save(state);
  return json(row.id);
}
