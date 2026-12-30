import assert from "node:assert/strict";
import test from "node:test";
import { initialState, people } from "../demo/seed.mjs";
import { discoveryApi, discoveryState } from "../demo/discovery.mjs";
import { correctionApi } from "../demo/corrections.mjs";
import { catalogApi, starterAction } from "../demo/catalog.mjs";
import { reportApi } from "../demo/reporting.mjs";
import { walletApi, demoAsset } from "../demo/wallet.mjs";
import { governanceApi } from "../demo/governance.mjs";

test("Discovery revisions, moderation, promotion and correction preserve source records", () => {
  let state = initialState();
  const [founder, yael, amir, , , daniel] = people;
  const call = (name, person, body = {}, table) => {
    const args = {
      path: "/rest/v1/" + (table ? "" : "rpc/") + name,
      method: table ? "GET" : "POST",
      state,
      person,
      body,
      query: new URLSearchParams(table),
      save() {},
      json: (data, status = 200) => ({ data, status }),
    };
    return (
      discoveryApi(args) ||
      correctionApi(args) ||
      walletApi(args) ||
      catalogApi(args) ||
      governanceApi(args) ||
      reportApi(args)
    );
  };
  const {
    rows: [source],
    assessments: [question, estimate],
  } = discoveryState(state);
  const evidence = estimate.evidence;
  const reply = { a: question.id, body: "Half an hour on the timer" };
  assert.equal(call("answer_assessment", daniel, reply).status, 200);
  assert.equal(call("answer_assessment", daniel, reply).status, 403);
  const next = "f3000000-0000-4000-8000-000000000001";
  assert.equal(
    call("revise_assessment", amir, {
      a: estimate.id,
      request_id: next,
      joules: "27000",
      evidence,
    }).data,
    next,
  );
  assert.equal(estimate.next.successor, next);
  assert.equal(
    call("moderate_assessment", founder, {
      a: next,
      expected: 0,
      hide: true,
      why: "Check meter reading",
    }).data,
    1,
  );
  const query = { photo_key: "eq." + source.photo_key };
  assert.equal(
    call("energy_assessments", daniel, {}, query).data.some(
      (row) => row.id === next,
    ),
    false,
  );
  assert.equal(
    call("energy_assessments", founder, {}, query).data.find(
      (row) => row.id === next,
    ).assessment_moderation[0].hidden,
    true,
  );
  const { formula, measurements, assumptions, references } = evidence;
  const approval = {
    event_id: source.id,
    decision: "approved",
    why: "Checked source",
    sources: [next],
    energy: "27000",
    expected: 1,
    expected_points: "27",
    calculation: { formula, measurements, assumptions, references },
    boundary: "electricity",
  };
  assert.throws(
    () => call("decide_energy", founder, approval),
    /Invalid demo review/,
  );
  call("moderate_assessment", founder, {
    a: next,
    expected: 1,
    hide: false,
    why: "Meter reading checked",
  });
  assert.equal(call("decide_energy", founder, approval).data, "27");
  const a = "f3000000-0000-4000-8000-000000000002";
  const d = {
    ...starterAction.definition,
    active: false,
    references,
    formula: ["*", "x1", 27000],
  };
  const promotion = { event_id: source.id, a, d, inputs: { x1: 1 } };
  assert.throws(
    () =>
      call("promote_discovery", founder, { ...promotion, inputs: { x1: 2 } }),
    /reproduce/,
  );
  assert.equal(call("promote_discovery", founder, promotion).data, 1);
  assert.equal(call("promote_discovery", founder, promotion).data, 1);
  assert.equal(
    call("action_versions", yael, {}, { published: "eq.true" }).data.some(
      (r) => r.action_id === a,
    ),
    false,
  );
  assert.equal(
    call("save_action", founder, {
      ...promotion,
      d: { ...d, active: true },
      publish: true,
      expected_version: 1,
    }).data,
    2,
  );
  assert.equal(
    call("action_versions", yael, {}, { published: "eq.true" }).data.some(
      (r) => r.action_id === a,
    ),
    true,
  );
  const p = call("proposals", founder, {}, {}).data.find(
    (row) => row.state === "submitted",
  ).id;
  call("review_proposal", founder, { p, decision: "voting" });
  const transfer = {
    a: demoAsset,
    recipient: yael.id,
    amt: "10",
    request_id: "f3000000-0000-4000-8000-000000000003",
    reason: "Thanks",
  };
  assert.equal(call("transfer", daniel, transfer).status, 200);
  const correction = {
    report_id: source.id,
    expected_points: "27",
    corrected_points: "20",
    why: "Remove duplicate interval",
  };
  assert.throws(
    () =>
      call("correct_reward", founder, { ...correction, corrected_points: "0" }),
    /Insufficient balance/,
  );
  const receipt = call("correct_reward", founder, correction).data;
  state = JSON.parse(JSON.stringify(state));
  assert.equal(call("correct_reward", founder, correction).data, receipt);
  assert.equal(call("tally", daniel, { p }).data.mine, 27);
  assert.equal(call("my_wallet", daniel).data.assets[0].balance, "10");
  assert.equal(
    call("reward_history", founder).data.find((row) => row.report === source.id)
      .corrected,
    "20",
  );
  assert.equal(
    call("my_wallet", daniel).data.activity.filter(
      (item) => item.type === "correction",
    ).length,
    1,
  );
  assert.equal(discoveryState(state).rows[0].discovery_energy.joules, "27000");
  assert.equal(discoveryState(state).rows[0].discovery_energy.points, "27");
});
