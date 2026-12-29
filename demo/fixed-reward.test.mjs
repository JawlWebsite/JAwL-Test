import assert from "node:assert/strict";
import test from "node:test";
import { catalogApi, currentCurrency, currencyPoints } from "./catalog.mjs";
import { people } from "./seed.mjs";

test("the fixed reward applies to new estimates, keeps the energy and can be undone", async () => {
  const [founder, yael] = people;
  const state = {};
  const json = (body) => body;
  const call = (name, person, body = {}) =>
    catalogApi({
      method: "POST",
      path: "/rest/v1/rpc/" + name,
      query: new URLSearchParams(),
      person,
      body,
      state,
      json,
      save() {},
    });
  const action = catalogApi({
    method: "GET",
    path: "/rest/v1/action_versions",
    query: new URLSearchParams("published=eq.true"),
    person: yael,
    state,
    json,
    save() {},
  })[0];
  const estimate = (x1) =>
    call("estimate_action", yael, {
      a: action.action_id,
      v: action.version,
      inputs: { x1 },
    });
  const before = estimate(2);
  const rule = (expected, new_fixed, new_per_day = null) =>
    call("set_reward_rule", founder, {
      expected,
      new_rate: "1000",
      new_fixed,
      new_per_day,
      confirmed: true,
    });
  assert.equal(rule(1, "1", 3), 2);
  assert.throws(() => rule(1, "2"));
  assert.throws(() => rule(2, "0"));
  assert.throws(() => rule(2, "1", 1001));
  assert.throws(() => rule(2, "1", 3), "an unchanged rule is refused");
  for (const x1 of [1, 2]) assert.equal(estimate(x1).points, "1");
  assert.equal(estimate(2).joules, before.joules);
  assert.equal(estimate(2).fixedReward, 1);
  assert.equal(currentCurrency(state).per_day, 3);
  assert.equal(currencyPoints({ rate: 1000 }, { cap: 100 }, 5000), 5);
  assert.equal(rule(2, null), 3);
  assert.deepEqual(estimate(2).points, before.points);
});
