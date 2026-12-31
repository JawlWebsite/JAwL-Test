// The member journey against a real LOCAL Supabase stack: Auth, PostgREST,
// Storage and the four functions. It writes synthetic data and refuses any
// other address. Hosted acceptance is a separate, approved step
// (docs/HOSTED_ACCEPTANCE_HE.md).
// Needs SUPABASE_URL, API_KEY (publishable or anon), FUNCTIONS (JSON, name to
// address) and FOUNDER_PASSWORD for the synthetic founder1. The functions run
// with a stand-in for Turnstile that accepts "good".
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "";
assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/, "local stack only");
const functions = JSON.parse(process.env.FUNCTIONS);
const c = "00000000-0000-0000-0000-000000000001";
const run = Date.now().toString(36);
const password = "synthetic-" + randomUUID();
const step = (text) => console.log("PASS " + text);

const route = (input, init) => {
  const name = String(input?.url ?? input).split("/functions/v1/")[1];
  return fetch(name ? functions[name] : input, init);
};
const client = () =>
  createClient(url, process.env.API_KEY, {
    auth: { persistSession: false },
    global: { fetch: route },
  });
const must = async (query) => {
  const { data, error } = await query;
  if (error) throw Error(error.message ?? "failed", { cause: error });
  return data;
};
const refused = async (query, why) => {
  const { data, error } = await query;
  assert.ok(error || data === null || data?.length === 0, why);
};
const mail = (name) => name + "@users.jawl.invalid";
const signIn = async (name, secret = password) => {
  const session = client();
  await must(
    session.auth.signInWithPassword({ email: mail(name), password: secret }),
  );
  return session;
};
function totp(secret) {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "")]
    .map((x) => letters.indexOf(x).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", key).update(time).digest();
  const at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, "0");
}

// 1. Registration and approval
const guest = client();
const names = ["maya_" + run, "omer_" + run];
const settings = await guest.rpc("read_config", { c });
const form = (username, captcha = "good") => ({
  username,
  password,
  displayName: username,
  acceptedRules: true,
  acceptedVersion: settings.data?.version ?? 0,
  captcha,
});
const failed = await guest.functions.invoke("register", {
  body: form(names[0], "bad"),
});
assert.ok(failed.error, "registration needs the robot check");
for (const name of names) {
  const { result } = await must(
    guest.functions.invoke("register", { body: form(name) }),
  );
  assert.equal(result, "pending");
}
const [maya, omer] = await Promise.all(names.map((name) => signIn(name)));
const person = {};
for (const [name, session] of [
  ["maya", maya],
  ["omer", omer],
])
  person[name] = await must(session.rpc("me"));
await refused(
  maya.from("action_versions").select("action_id"),
  "a pending member sees no actions",
);
step("registration through the function, robot check, pending until approved");

const founder = await signIn("founder1", process.env.FOUNDER_PASSWORD);
await refused(
  founder.rpc("set_membership", { c, p: person.maya, s: "active" }),
  "the Founder needs the second step",
);
const factor = await must(
  founder.auth.mfa.enroll({ factorType: "totp", friendlyName: run }),
);
await must(
  founder.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: totp(factor.totp.secret),
  }),
);
for (const p of Object.values(person))
  await must(founder.rpc("set_membership", { c, p, s: "active" }));
step("Founder refused without the code, approves both members with it");

// 2. Recovery
const codes = await must(omer.rpc("new_recovery_codes"));
const next = "changed-" + randomUUID();
const change = (code) =>
  guest.functions.invoke("recover", {
    body: { username: names[1], password: next, code, captcha: "good" },
  });
assert.equal((await must(change(codes[0]))).result, "password_changed");
assert.ok((await change(codes[0])).error, "a code works once");
await refused(omer.rpc("live_login"), "the old session is closed");
assert.ok(
  (await client().auth.signInWithPassword({ email: mail(names[1]), password }))
    .error,
);
const member = await signIn(names[1], next);
step("recovery code works once, closes the old login and password");

// 3. Report, privacy, approval, exact reward
const { sample, ...definition } = JSON.parse(
  await readFile(new URL("../src/energy/catalog.json", import.meta.url)),
).walkOrCycleTrip;
const action = randomUUID();
await must(
  founder.rpc("save_action", {
    c,
    a: action,
    expected_version: 0,
    d: { rate: 1000, active: true, ...definition },
    inputs: sample,
    publish: true,
  }),
);
const picture = await readFile(
  new URL("../demo/photos/cycle-parking.jpg", import.meta.url),
);
// The server refuses the same pixels twice, so every photo gets its own colours.
const photo = () => {
  const copy = Buffer.from(picture);
  const table = copy.indexOf(Buffer.from([255, 219])) + 5;
  for (let i = 1; i < 6; i++) copy[table + i] = 1 + Math.random() * 60;
  return copy;
};
const send = async (km, share) => {
  const id = randomUUID();
  const path = `${c}/${id}.jpg`;
  await must(
    maya.storage
      .from("jawl-proof")
      .upload(path, photo(), { contentType: "image/jpeg" }),
  );
  // The function decides alone who is asking, without the platform's JWT check (RC-J).
  const forged = [
    { alg: "none" },
    { sub: person.maya, role: "authenticated" },
    {},
  ]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .join(".");
  for (const bearer of [null, "", process.env.API_KEY, "x", forged]) {
    const answer = await fetch(functions["verify-proof"], {
      method: "POST",
      headers: {
        apikey: process.env.API_KEY,
        "Content-Type": "application/json",
        ...(bearer === null ? {} : { Authorization: "Bearer " + bearer }),
      },
      body: JSON.stringify({ request_id: id }),
    });
    assert.equal(answer.status, 400);
    assert.deepEqual(await answer.json(), { verified: false });
  }
  for (const session of [guest, founder])
    assert.ok(
      (
        await session.functions.invoke("verify-proof", {
          body: { request_id: id },
        })
      ).error,
      "only the owner has a photo checked",
    );
  const checked = await must(
    maya.functions.invoke("verify-proof", { body: { request_id: id } }),
  );
  assert.equal(checked.verified, true);
  await must(
    maya.rpc("submit_report", {
      c,
      a: action,
      v: 1,
      inputs: { x1: km, _photoActivity: true },
      description: "Synthetic trip",
      request_id: id,
      share_members: share,
      share_guests: false,
    }),
  );
  return { id, path };
};
const first = await send(2.5, false);
const second = await send(4, true);
for (const session of [guest, member])
  await refused(
    session.storage.from("jawl-proof").download(first.path),
    "a proof stays private",
  );
assert.ok(
  !(await founder.storage.from("jawl-proof").download(first.path)).error,
);
step("photo checked by the server, report sent, proof closed to others");

const decide = (id, points, photoToo) =>
  founder.rpc("review_report", {
    report_id: id,
    decision: "approved",
    reason: null,
    joules: null,
    expected_points: points,
    allow_photo: photoToo,
  });
const rates = () =>
  must(
    founder
      .from("currency_rates")
      .select("version,rate")
      .order("version", { ascending: false })
      .limit(1)
      .single(),
  );
const before = await rates();
assert.ok((await decide(first.id, 4999, false)).error, "wrong sum refused");
await must(decide(first.id, 5000, false));
// A repeated approval is harmless. The balance below shows one payment.
await decide(first.id, 5000, false);
// The second report was sent at the old rate and keeps it.
const doubled = Number(before.rate) * 2;
await must(
  founder.rpc("publish_currency", {
    c,
    expected: before.version,
    new_rate: doubled,
    confirmed: true,
  }),
);
await must(decide(second.id, 8000, true));
await must(
  founder.rpc("publish_currency", {
    c,
    expected: before.version + 1,
    new_rate: before.rate,
    confirmed: true,
  }),
);
const reports = await must(
  founder
    .from("reports")
    .select("id,approved_j,points,estimate")
    .in("id", [first.id, second.id]),
);
const of = (id) => reports.find((r) => r.id === id);
assert.equal(Number(of(first.id).approved_j), 5000000);
assert.equal(Number(of(second.id).approved_j), 8000000);
assert.equal(Number(of(second.id).points), 8000);
step("exact rewards, one payment, an earlier report keeps its rate");

const balance = async (session) =>
  JSON.stringify(await must(session.rpc("my_wallet", { c })));
assert.match(await balance(maya), /13000(\.0+)?\b/);
const [energy] = await must(
  maya.from("assets").select("id").eq("symbol", "JAwL"),
);
const transfer = {
  c,
  a: energy.id,
  recipient: person.omer,
  amt: 1000,
  request_id: randomUUID(),
  reason: "Thanks for the help",
};
await must(maya.rpc("transfer", transfer));
await must(maya.rpc("transfer", transfer));
assert.match(await balance(maya), /12000(\.0+)?\b/);
assert.match(await balance(member), /1000(\.0+)?\b/);
const latest = async (session) =>
  (await must(session.rpc("my_wallet", { c }))).activity[0];
assert.equal((await latest(member)).reason, "Thanks for the help");
assert.match(
  (
    await maya.rpc("transfer", {
      ...transfer,
      request_id: randomUUID(),
      reason: " ",
    })
  ).error.message,
  /reason or photo required/,
);
// A photo instead of a reason. One unit goes and comes back.
const shot = randomUUID();
const sent = `${c}/${shot}.jpg`;
const shows = async (session) =>
  !(await session.storage.from("jawl-proof").download(sent)).error;
const picturesque = {
  ...transfer,
  amt: 1,
  request_id: shot,
  reason: null,
  with_photo: true,
  share: true,
};
await must(
  maya.storage
    .from("jawl-proof")
    .upload(sent, photo(), { contentType: "image/jpeg" }),
);
assert.ok((await maya.rpc("transfer", picturesque)).error);
await must(
  maya.functions.invoke("verify-proof", { body: { request_id: shot } }),
);
assert.equal(await shows(member), false);
await must(maya.rpc("transfer", picturesque));
assert.equal((await latest(member)).photo, sent);
assert.ok(
  (await shows(member)) && (await shows(maya)) && (await shows(founder)),
);
assert.equal((await latest(member)).counterparty.he, names[0]);
assert.equal((await latest(member)).sources[0].name.en, definition.name.en);
assert.deepEqual((await latest(maya)).sources, (await latest(member)).sources);
// In the Spiral only after the Founder agreed, for members, without names.
const inFeed = async (session) =>
  (await must(session.rpc("spiral", { c }))).photos.find((x) => x.transfer);
assert.equal(await inFeed(member), undefined);
assert.equal((await must(member.from("transfers").select("id"))).length, 0);
const [queued] = await must(
  founder
    .from("transfers")
    .select("id,photo_key")
    .eq("share_members", true)
    .is("shown", null),
);
assert.equal(queued.id, shot);
assert.ok(
  (await maya.rpc("review_transfer_photo", { p: shot, approve: true })).error,
);
await must(founder.rpc("review_transfer_photo", { p: shot, approve: true }));
const shownItem = await inFeed(member);
assert.ok(shownItem.key === queued.photo_key && !("name" in shownItem));
const seenBy = (session) =>
  session.functions.invoke("photo", { body: { key: queued.photo_key } });
assert.ok(!(await seenBy(member)).error);
assert.ok((await member.rpc("remove_transfer_photo", { p: shot })).error);
await must(maya.rpc("remove_transfer_photo", { p: shot }));
assert.ok((await seenBy(member)).error);
assert.equal(await shows(member), false);
assert.equal((await latest(member)).photo, undefined);
await must(
  member.rpc("transfer", {
    ...transfer,
    recipient: person.maya,
    amt: 1,
    request_id: randomUUID(),
    reason: "Back",
  }),
);
// A promise larger than the balance moves nothing and is cancelled.
const promise = {
  ...transfer,
  recipient: person.maya,
  amt: 500000,
  request_id: randomUUID(),
  reason: "Later",
};
assert.match(
  (await member.rpc("transfer", promise)).error.message,
  /insufficient/,
);
assert.equal(
  await must(member.rpc("transfer", { ...promise, conditional: true })),
  null,
);
assert.equal(
  (await must(maya.rpc("my_wallet", { c }))).promises[0].reason,
  "Later",
);
await must(member.rpc("cancel_pledge", { p: promise.request_id }));
assert.equal((await must(maya.rpc("my_wallet", { c }))).promises.length, 0);
step("wallet balance, history and a retry that pays once");

// 4. Photo consent
const { photo_key: key } = await must(
  founder.from("reports").select("photo_key").eq("id", second.id).single(),
);
const view = (session) => session.functions.invoke("photo", { body: { key } });
assert.ok(!(await view(member)).error, "members see a shared photo");
assert.ok((await view(guest)).error, "guests do not");
await must(maya.rpc("withdraw_photo", { report_id: second.id }));
assert.ok((await view(member)).error, "withdrawal hides it");
assert.match(await balance(maya), /12000(\.0+)?\b/);
step("photo follows consent, withdrawal keeps the reward");

// 5. Proposal and vote
const proposal = randomUUID();
await must(
  maya.rpc("propose", {
    c,
    proposal_id: proposal,
    title: "Synthetic proposal",
    // The simple form sends one text.
    category: "",
    description: "",
    rationale: "",
    submit: true,
  }),
);
await must(
  founder.rpc("review_proposal", {
    p: proposal,
    decision: "voting",
    why: null,
  }),
);
await must(maya.rpc("vote", { p: proposal, choice: true }));
await must(member.rpc("vote", { p: proposal, choice: false }));
assert.ok((await guest.rpc("vote", { p: proposal, choice: true })).error);
const kinds = (await must(maya.from("notifications").select("kind"))).map(
  (n) => n.kind,
);
assert.ok(kinds.includes("voting"), String(kinds));
assert.ok(
  kinds.some((k) => /approved/.test(k)),
  String(kinds),
);
step("proposal, frozen weights, votes and notices: " + [...new Set(kinds)]);

// 6. The Founder records an action for a member
const credit = (session, points, extra = {}) =>
  session.rpc("credit_action", {
    c,
    p: person.omer,
    a: action,
    v: 1,
    inputs: { x1: points / 2000 },
    description: "Told me about the walk",
    request_id: randomUUID(),
    asked: true,
    with_photo: false,
    expected_points: points,
    ...extra,
  });
const oneStep = await signIn("founder1", process.env.FOUNDER_PASSWORD);
for (const [session, extra] of [
  [guest],
  [maya],
  [oneStep],
  [founder, { asked: false }],
  [founder, { p: await must(founder.rpc("me")) }],
  [founder, { expected_points: 5999 }],
  [founder, { with_photo: true }],
])
  assert.ok((await credit(session, 6000, extra)).error, "credit refused");
const again = { request_id: randomUUID() };
await Promise.all(
  [1, 2, 3].map(async () => must(credit(founder, 6000, again))),
);
assert.match((await credit(founder, 6000)).error.message, /similar report/);
const shown = randomUUID();
await must(
  founder.storage
    .from("jawl-proof")
    .upload(`${c}/${shown}.jpg`, photo(), { contentType: "image/jpeg" }),
);
await must(
  founder.functions.invoke("verify-proof", { body: { request_id: shown } }),
);
await must(credit(founder, 2000, { request_id: shown, with_photo: true }));
assert.match(await balance(member), /9000(\.0+)?\b/);
const recorded = await must(
  member.from("reports").select("id,proof,recorded_by,status"),
);
assert.equal(recorded.length, 2);
assert.ok(recorded.every((r) => r.recorded_by && r.status === "approved"));
assert.equal(recorded.find((r) => r.id !== shown).proof, null);
const path = `${c}/${shown}.jpg`;
assert.ok(!(await member.storage.from("jawl-proof").download(path)).error);
await refused(maya.storage.from("jawl-proof").download(path), "private");
const { photo_key: seen } = await must(
  founder.from("reports").select("photo_key").eq("id", shown).single(),
);
const inSpiral = async (session) =>
  (await must(session.rpc("spiral", { c }))).photos.find((x) => x.key === seen);
const file = (session) =>
  session.functions.invoke("photo", { body: { key: seen } });
assert.equal((await inSpiral(maya)).name, null);
assert.ok(!(await file(maya)).error && (await file(guest)).error);
assert.equal(await inSpiral(guest), undefined);
assert.ok((await maya.rpc("name_photo", { report_id: shown })).error);
await must(member.rpc("name_photo", { report_id: shown }));
assert.equal((await inSpiral(maya)).name, names[1]);
const told = await must(
  member.from("notifications").select("kind").eq("kind", "credited"),
);
assert.equal(told.length, 2);
step("Founder credit: refusals, one payment for three requests, notice");

// 7. A report without a quantity
const quick = randomUUID();
await must(
  maya.storage
    .from("jawl-proof")
    .upload(`${c}/${quick}.jpg`, photo(), { contentType: "image/jpeg" }),
);
await must(
  maya.functions.invoke("verify-proof", { body: { request_id: quick } }),
);
await must(
  maya.rpc("submit_report", {
    c,
    a: action,
    v: 1,
    inputs: null,
    description: "",
    request_id: quick,
    share_members: true,
    share_guests: false,
  }),
);
const row = () =>
  must(maya.from("reports").select("*").eq("id", quick).single());
assert.equal((await row()).estimate, null);
assert.ok((await decide(quick, null, false)).error, "no estimate, no approval");
const evaluation = { report_id: quick, inputs: { x1: 1 } };
assert.ok((await maya.rpc("evaluate_report", evaluation)).error);
assert.ok((await oneStep.rpc("evaluate_report", evaluation)).error);
await must(
  founder.rpc("evaluate_report", {
    ...evaluation,
    inputs: { x1: 2 },
  }),
);
// The Founder corrects the quantity before deciding.
await must(founder.rpc("evaluate_report", evaluation));
await must(decide(quick, 2000, true));
assert.equal(Number((await row()).points), 2000);
step(
  "report without a quantity: unestimated, evaluated, corrected, approved once",
);
