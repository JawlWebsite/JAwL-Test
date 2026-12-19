import test from "node:test"; import assert from "node:assert";
import { assist } from "./assist/handler.js";
const mk = ({ rate = true, rpc = {}, upd = {}, revoke = {} } = {}) => { const calls = [];
  return { calls, db: { rpc: async (n, a) => { calls.push(n); if (n === "rate_ok") return { data: rate }; if (n === "revoke_sessions") return revoke.throws ? (() => { throw 1; })() : revoke; return rpc[n] ?? { data: null }; },
    auth: { admin: { updateUserById: async () => { if (upd.throws) throw 1; return upd; } } } } }; };
const human = (ok = true) => async () => ok;
const req = { action: "request", username: "dana_x", note: "lost phone", captcha: "t" };
const red = { action: "redeem", username: "dana_x", token: "a".repeat(32), password: "x".repeat(12), captcha: "t" };
test("request answers the same for every outcome", async () => {
  for (const rpc of [{ request_recovery: { data: "received" } }, { request_recovery: { data: null } }]) {
    assert.deepEqual(await assist(req, "ip", mk({ rpc }).db, human()), [200, "received"]); }
});
test("db failure is a neutral retry, not an oracle", async () => assert.deepEqual(await assist(req, "ip", mk({ rpc: { request_recovery: { error: 1 } } }).db, human()), [503, "try_later"]));
test("bad input, bot and rate limit stop before the database", async () => {
  const m = mk(); assert.equal((await assist({ ...req, username: "A" }, "ip", m.db, human()))[0], 400);
  assert.equal((await assist({ ...red, token: "zz" }, "ip", m.db, human()))[0], 400);
  assert.equal((await assist(req, "ip", m.db, human(false)))[0], 400);
  assert.deepEqual(m.calls, []);
  assert.equal((await assist(req, "ip", mk({ rate: false }).db, human()))[0], 429);
});
test("redeem: wrong token gives one neutral failure", async () => assert.deepEqual(await assist(red, "ip", mk().db, human()), [400, "recovery_failed"]));
test("redeem: success revokes sessions after the password change", async () => {
  const m = mk({ rpc: { redeem_recovery: { data: "uid" } } }); assert.deepEqual(await assist(red, "ip", m.db, human()), [200, "password_changed"]);
  assert.ok(m.calls.indexOf("revoke_sessions") > m.calls.indexOf("redeem_recovery")); });
test("redeem: failed or lost password update is reported honestly", async () => {
  assert.equal((await assist(red, "ip", mk({ rpc: { redeem_recovery: { data: "u" } }, upd: { error: 1 } }).db, human()))[0], 500);
  assert.equal((await assist(red, "ip", mk({ rpc: { redeem_recovery: { data: "u" } }, upd: { throws: 1 } }).db, human()))[0], 503);
  assert.equal((await assist(red, "ip", mk({ rpc: { redeem_recovery: { data: "u" } }, revoke: { error: 1 } }).db, human()))[0], 503); });
