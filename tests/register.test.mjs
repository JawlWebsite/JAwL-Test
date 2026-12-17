import test from "node:test"; import assert from "node:assert";
import { register } from "../supabase/functions/register/handler.js";
const body = { username: "dana", displayName: "D", password: "x".repeat(12), acceptedRules: true };
const run = async (profile, human = true) => { const log = [];
  const db = { rpc: async (n) => n === "rate_ok" ? { data: true } : profile(), auth: { admin: {
    createUser: async () => (log.push("create"), { data: { user: { id: "1" } } }), deleteUser: async () => (log.push("delete"), {}) } } };
  return [(await register(body, "ip", db, async () => human))[0], log.join()]; };
test("success keeps user", async () => assert.deepEqual(await run(() => ({ data: "pending" })), [200, "create"]));
test("db error removes user", async () => assert.deepEqual(await run(() => ({ error: 1 })), [400, "create,delete"]));
test("db throw removes user", async () => assert.deepEqual(await run(() => { throw 1; }), [400, "create,delete"]));
test("bot creates nothing", async () => assert.deepEqual(await run(() => ({}), false), [400, ""]));
