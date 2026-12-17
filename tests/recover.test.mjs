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
