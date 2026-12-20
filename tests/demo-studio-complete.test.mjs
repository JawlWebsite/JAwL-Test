import assert from "node:assert/strict";
import test from "node:test";
import { initialState, people } from "../demo/seed.mjs";
import { publishDueConfigs, scheduleApi } from "../demo/schedule.mjs";
import { catalogApi } from "../demo/catalog.mjs";
import { checkRewardWindows } from "../demo/reward-limits.mjs";

test("cancelled schedules stay cancelled and overdue drafts publish once after restart", () => {
  let state = initialState();
  state.versions.unshift({
    version: 2,
    state: "draft",
    data: { public: { title: "A new title" } },
  });
  const due = Date.now() + 60_000;
  const call = (name, body, person = people[0]) =>
    scheduleApi({
      path: "/rest/v1/rpc/" + name,
      method: "POST",
      body,
      person,
      state,
      save() {},
      json: (data, status = 200) => ({ data, status }),
    });
  const schedule = { expected: 2, due_at: new Date(due).toISOString() };
  assert.equal(call("schedule_config", schedule, people[1]).status, 403);
  const first = call("schedule_config", schedule).data;
  call("cancel_config", { job: first });
  publishDueConfigs(state, () => {}, due + 1);
  assert.equal(state.versions[0].state, "draft");
  call("schedule_config", schedule);
  state = JSON.parse(JSON.stringify(state));
  publishDueConfigs(state, () => {}, due + 1);
  publishDueConfigs(state, () => {}, due + 1);
  assert.equal(state.versions.filter((v) => v.state === "published").length, 1);
  assert.equal(state.versions[0].version, 3);
  assert.equal(state.versions[0].data.public.title, "A new title");
  assert.deepEqual(
    state.schedule.map((row) => row.state),
    ["published", "cancelled"],
  );
});

test("catalog reward policy versions require a confirmed quote and enforce UTC thresholds", () => {
  const state = initialState();
  const terms = {
    rate: 1000,
    cap: 20,
    dailyCap: 30,
    weeklyCap: 50,
    rounding: "down",
  };
  const call = (name, body) =>
    catalogApi({
      path: "/rest/v1/rpc/" + name,
      method: "POST",
      body,
      person: people[0],
      state,
      save() {},
      json: (value) => value,
    });
  assert.equal(
    call("preview_catalog_reward", { terms, joules: "35000" }),
    "20",
  );
  assert.throws(
    () =>
      call("save_catalog_reward", {
        terms,
        joules: "35000",
        expected: 0,
        confirmed: "35",
      }),
    /changed preview/,
  );
  assert.equal(
    call("save_catalog_reward", {
      terms,
      joules: "35000",
      expected: 0,
      confirmed: "20",
    }),
    1,
  );
  assert.equal(
    call("save_catalog_reward", {
      terms: { ...terms, cap: 10 },
      joules: "35000",
      expected: 1,
      confirmed: "10",
    }),
    2,
  );
  assert.deepEqual(state.catalogRewards[1].terms, terms);
  assert.throws(
    () =>
      checkRewardWindows(
        [{ points: 20, reviewed_at: "2026-12-21T00:00:00Z" }],
        11,
        30,
        50,
        new Date("2026-12-21T12:00:00Z"),
      ),
    /daily reward limit/,
  );
});
