import test from "node:test"; import assert from "node:assert";
import { recover } from "../supabase/functions/recover/handler.js";
const b = { username: "dana", password: "x".repeat(12), code: "c" };
const run = async ({ ok = true, id = "1", fail = null } = {}) => (await recover(b, "ip",
  { rpc: async (n) => ({ data: n === "rate_ok" ? ok : id }), auth: { admin: { updateUserById: async () => ({ error: fail }) } } }, async () => true))[0];
test("success", async () => assert.equal(await run(), 200));
test("rate limited", async () => assert.equal(await run({ ok: false }), 429));
test("bad code", async () => assert.equal(await run({ id: null }), 400));
test("password update failure", async () => assert.equal(await run({ fail: 1 }), 500));
