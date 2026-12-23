import test from "node:test"; import assert from "node:assert";
import { assist, verify, message } from "./assist/handler.js";
const { subtle } = globalThis.crypto;
const pair = async () => subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const spki = async (k) => b64(await subtle.exportKey("spki", k.publicKey));
const sign = async (k, text) => b64(await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privateKey, new TextEncoder().encode(text)));
const RID = "11111111-1111-4111-8111-111111111111", CID = "22222222-2222-4222-8222-222222222222", NONCE = "ab".repeat(32);
async function setup(over = {}) {
  const k = await pair(), calls = [];
  const rpc = { rate_ok: { data: true }, get_recovery_challenge: { data: { challenge_id: CID, request_id: RID, nonce: NONCE, public_key: await spki(k) } },
    consume_recovery: { data: "uid" }, revoke_sessions: {}, finish_recovery: { data: "completed" }, ...over.rpc };
  const db = { rpc: async (n, a) => { calls.push([n, a]); const r = rpc[n] ?? {}; if (r.throws) throw new Error("x"); return r; },
    auth: { admin: { updateUserById: async () => { if (over.upd?.throws) throw new Error("t"); return over.upd ?? {}; } } } };
  const body = { action: "redeem", username: "dana_x", challenge_id: CID, signature: await sign(k, message(RID, NONCE)), password: "x".repeat(12), captcha: "t" };
  return { k, calls, db, body };
}
const human = async () => true;
test("verify accepts the member's signature only", async () => {
  const a = await pair(), b = await pair(), pub = await spki(a), sig = await sign(a, "m");
  assert.equal(await verify(pub, "m", sig), true); assert.equal(await verify(pub, "other", sig), false);
  assert.equal(await verify(await spki(b), "m", sig), false); assert.equal(await verify(pub, "m", "AAAA"), false); assert.equal(await verify("zz", "m", sig), false);
});
test("redeem succeeds: proof consumed, password set, sessions revoked, then confirmed", async () => {
  const s = await setup(); assert.deepEqual(await assist(s.body, "ip", s.db, human), [200, "password_changed"]);
  const order = s.calls.map((c) => c[0]).filter((n) => n !== "rate_ok");
  assert.deepEqual(order, ["get_recovery_challenge", "consume_recovery", "revoke_sessions", "finish_recovery"]);
  assert.deepEqual(s.calls.at(-1)[1], { req: RID, password_ok: true, sessions_ok: true });
});
test("a bad signature never reaches consumption", async () => {
  const s = await setup(); s.body.signature = await sign(await pair(), message(RID, NONCE));
  assert.deepEqual(await assist(s.body, "ip", s.db, human), [400, "recovery_failed"]); assert.ok(!s.calls.some((c) => c[0] === "consume_recovery"));
});
test("expired, used or foreign challenge gives the same neutral failure", async () => {
  const s = await setup({ rpc: { get_recovery_challenge: { data: null } } }); assert.deepEqual(await assist(s.body, "ip", s.db, human), [400, "recovery_failed"]);
  const t = await setup({ rpc: { consume_recovery: { data: null } } }); assert.deepEqual(await assist(t.body, "ip", t.db, human), [400, "recovery_failed"]);
});
test("Auth error: password not changed, reported as failed, retry allowed by the database", async () => {
  const s = await setup({ upd: { error: 1 }, rpc: { finish_recovery: { data: "authorized" } } });
  assert.deepEqual(await assist(s.body, "ip", s.db, human), [500, "recovery_failed_try_again"]);
  assert.deepEqual(s.calls.at(-1)[1], { req: RID, password_ok: false, sessions_ok: false }); assert.ok(!s.calls.some((c) => c[0] === "revoke_sessions"));
});
test("Auth timeout is uncertain, never reported as success", async () => {
  const s = await setup({ upd: { throws: 1 }, rpc: { finish_recovery: { data: "authorized" } } }); assert.deepEqual(await assist(s.body, "ip", s.db, human), [503, "recovery_uncertain"]);
});
test("failed session revocation is not completion", async () => {
  const s = await setup({ rpc: { revoke_sessions: { error: 1 }, finish_recovery: { data: "revocation_pending" } } });
  assert.deepEqual(await assist(s.body, "ip", s.db, human), [202, "password_changed_sessions_pending"]); assert.deepEqual(s.calls.at(-1)[1], { req: RID, password_ok: true, sessions_ok: false });
  const t = await setup({ rpc: { revoke_sessions: { throws: 1 }, finish_recovery: { data: "revocation_pending" } } }); assert.equal((await assist(t.body, "ip", t.db, human))[0], 202);
});
test("lost confirmation is uncertain", async () => {
  const s = await setup({ rpc: { finish_recovery: { error: 1 } } }); assert.deepEqual(await assist(s.body, "ip", s.db, human), [503, "recovery_uncertain"]);
});
test("challenge answers have the same shape for unknown and real members, without the public key", async () => {
  const known = await setup({ rpc: { issue_recovery_challenge: { data: { challenge_id: CID, request_id: RID, nonce: NONCE, public_key: "SECRET" } } } });
  const a = (await assist({ action: "challenge", username: "dana_x", captcha: "t" }, "ip", known.db, human))[1];
  const b = (await assist({ action: "challenge", username: "nobody", captcha: "t" }, "ip", (await setup({ rpc: { issue_recovery_challenge: { data: null } } })).db, human))[1];
  assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort()); assert.ok(!JSON.stringify(a).includes("SECRET")); assert.equal(b.nonce.length, 64);
});
test("request answers identically; bad input, bot and quota stop before the database", async () => {
  const s = await setup(); const r = { action: "request", username: "dana_x", note: "x", captcha: "t" };
  assert.deepEqual(await assist(r, "ip", s.db, human), [200, "received"]);
  const m = await setup(); assert.equal((await assist({ ...r, username: "A" }, "ip", m.db, human))[0], 400); assert.equal((await assist(r, "ip", m.db, async () => false))[0], 400);
  assert.equal((await assist({ ...m.body, signature: "!!" }, "ip", m.db, human))[0], 400); assert.deepEqual(m.calls, []);
  assert.equal((await assist(r, "ip", (await setup({ rpc: { rate_ok: { data: false } } })).db, human))[0], 429);
});
