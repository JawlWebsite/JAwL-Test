import test from "node:test"; import assert from "node:assert";
import { recover } from "../supabase/functions/recover/handler.js";
const b = { username: "dana", password: "x".repeat(12), code: "c" };
const run = async ({ ok = true, id = "1", fail = null } = {}) => (await recover(b, "ip",
  { rpc: async (n) => ({ data: n === "rate_ok" ? ok : id }), auth: { admin: { updateUserById: async () => ({ error: fail }) } } }, async () => true))[0];
test("success", async () => assert.equal(await run(), 200));
test("rate limited", async () => assert.equal(await run({ ok: false }), 429));
test("bad code", async () => assert.equal(await run({ id: null }), 400));
test("password update failure", async () => assert.equal(await run({ fail: 1 }), 500));
test("captcha failure never consumes a username attempt", async () => {
  assert.equal((await recover(b, "ip", {rpc: assert.fail}, async () => false))[0], 400);
});
test("failure of final revocation is retried without repeating password change", async () => {
  for (const persistent of [true, false]) {
    let revokes = 0, changes = 0;
    const db = {
      rpc: async n => {
        if (n !== "revoke_sessions") return { data: true };
        if (++revokes === 1) throw Error();
        return { error: persistent };
      },
      auth: { admin: { updateUserById: async () => { changes++; return {error:null}; } } }
    };
    const result = await recover(b, "ip", db, async () => true);
    assert.deepEqual(result, persistent ? [503,"recovery_uncertain"] : [200,"password_changed"]);
    assert.equal(revokes, 2);
    assert.equal(changes, 1);
  }
});

const key = "a".repeat(64), human = async () => true;
const mock = ({ user = "1", update = { error: null }, allow = true } = {}) => {
  const calls = [];
  return { calls, rpc: async (n, a) => {
    calls.push(n === "rate_ok" ? a.k : n);
    return n === "rate_ok" ? { data: allow } : { data: n === "start_recovery" ? "ABCD2345" : n === "revoke_sessions" ? null : user, error: null };
  }, auth: { admin: { updateUserById: async () => { calls.push("password"); return update; } } } };
};
test("a request returns its code and sets no password", async () => {
  const db = mock();
  assert.deepEqual(await recover({ step: "request", username: "Dana", key }, "ip", db, human), [200, "ABCD2345"]);
  assert.deepEqual(db.calls, ["recq-ip:ip", "recq-user:dana", "start_recovery"]);
});
test("finishing needs an approved request and is not limited per member", async () => {
  const b = { step: "finish", key, password: "x".repeat(12) };
  let db = mock({ user: null });
  assert.deepEqual(await recover(b, "ip", db, human), [400, "recovery_waiting"]);
  assert.deepEqual(db.calls, ["recf-ip:ip", "finish_recovery"]);
  db = mock();
  assert.deepEqual(await recover(b, "ip", db, human), [200, "password_changed"]);
  assert.deepEqual(db.calls, ["recf-ip:ip", "finish_recovery", "password", "revoke_sessions"]);
  db = mock({ update: { error: { status: 422 } } });
  assert.deepEqual(await recover(b, "ip", db, human), [500, "recovery_restart"]);
  assert.equal((await recover(b, "ip", mock({ allow: false }), human))[0], 429);
});
test("a lost Auth reply is reported as uncertain after closing sessions", async () => {
  for (const body of [{ step: "finish", key, password: "x".repeat(12) }, b]) {
    const db = mock({ update: { error: { name: "AuthRetryableFetchError", status: 0 } } });
    assert.deepEqual(await recover(body, "ip", db, human), [503, "recovery_uncertain"]);
    assert.ok(db.calls.includes("revoke_sessions"));
  }
});
test("malformed steps and failed human checks never reach the database", async () => {
  const none = { rpc: assert.fail };
  for (const x of [{ step: "request", username: "dana", key: "short" }, { step: "finish", key, password: "short" },
    { step: "constructor", key }, { step: "finish", password: "x".repeat(12) }])
    assert.deepEqual(await recover(x, "ip", none, human), [400, "invalid_input"]);
  assert.deepEqual(await recover({ step: "request", username: "dana", key }, "ip", none, async () => false), [400, "bot_check_failed"]);
});
