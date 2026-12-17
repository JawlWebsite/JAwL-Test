import test from "node:test";
import assert from "node:assert/strict";
import { COMMUNITY, register } from "../supabase/functions/register/handler.js";

const body = { username: "Dana", password: "x".repeat(12), displayName: " D ", acceptedRules: true, acceptedVersion: 0 };
function stub(write) {
  const users = new Map();
  return {
    users,
    auth: { admin: {
      async createUser(user) {
        if (users.has(user.email)) return { error: true };
        users.set(user.email, user);
        return { data: { user: { id: "1" } } };
      },
      async deleteUser() { users.clear(); }
    } },
    rpc: async (name, args) => name === "rate_ok" ? { data: true } : write(name, args)
  };
}
const run = (db, input = body, human = true) => register(input, "ip", db, async () => human);

test("lost response after commit retains the account and retries the same identity", async () => {
  let calls = 0;
  const db = stub((name, args) => {
    assert.equal(name, "register_username");
    assert.equal(args.auth_id, "1");
    assert.equal(args.accepted_version, 0);
    assert.equal(args.dname, "D");
    if (!calls++) throw new Error("response lost");
    return { data: "pending" };
  });
  assert.deepEqual(await run(db), [200, "pending"]);
  assert.equal(calls, 2);
  assert.equal(db.users.get("dana@users.jawl.invalid").app_metadata.jawl_community, COMMUNITY);
  assert.equal((await run(db))[0], 400);
  assert.equal(db.users.size, 1);
});
test("unresolved write preserves identity for authenticated completion", async () => {
  for (const fail of [() => ({error: true}), () => { throw Error(); }]) {
    const db = stub(fail);
    assert.equal((await run(db))[0], 400);
    assert.equal(db.users.size, 1);
  }
});
test("reject bot, absent consent or invalid version before creating user", async () => {
  const db = stub(() => ({ data: "active" }));
  assert.equal((await run(db, body, false))[0], 400);
  for (const patch of [{acceptedRules:false}, {acceptedVersion:null}, {acceptedVersion:-1}])
    assert.equal((await run(db, {...body,...patch}))[0], 400);
  assert.equal(db.users.size, 0);
});
