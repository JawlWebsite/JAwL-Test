import { catalogApi } from "../demo/catalog.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { reportApi } from "../demo/reporting.mjs";
import { initialState, people } from "../demo/seed.mjs";

test("demo report credits once and requires separate photo approval and consent", () => {
  const state = initialState();
  const [founder, member, other] = people;
  const call = (path, person, body = {}, method = "POST") => {
    const args = {
      path,
      person,
      body,
      method,
      query: new URLSearchParams(),
      state,
      save() {},
      json: (data, status = 200) => ({ data, status }),
    };
    return catalogApi(args) || reportApi(args);
  };
  const rpc = (name, person, body) =>
    call("/rest/v1/rpc/" + name, person, body);
  const {
    data: [action],
  } = call("/rest/v1/action_versions", member, {}, "GET");
  const scenarios = [
    {
      member: false,
      guest: false,
      publish: true,
      guestVisible: false,
      memberVisible: false,
    },
    {
      member: true,
      guest: false,
      publish: true,
      guestVisible: false,
      memberVisible: true,
    },
    {
      member: true,
      guest: true,
      publish: false,
      guestVisible: false,
      memberVisible: false,
    },
    {
      member: true,
      guest: true,
      publish: true,
      guestVisible: true,
      memberVisible: true,
    },
  ];
  for (const [index, scenario] of scenarios.entries()) {
    const id = "b1000000-0000-4000-8000-00000000000" + index;
    const proof = "00000000-0000-0000-0000-000000000001/" + id + ".jpg";
    assert.equal(
      call("/storage/v1/object/jawl-proof/" + proof, member, {
        jpeg: "fixture",
      }).status,
      200,
    );
    const submit = {
      request_id: id,
      a: action.action_id,
      v: action.version,
      inputs: { x1: 2 },
      description: "Fixture",
      share_members: scenario.member,
      share_guests: scenario.guest,
    };
    assert.equal(rpc("submit_report", member, submit).status, 403);
    assert.equal(call("/functions/v1/verify-proof", other, submit).status, 403);
    assert.equal(
      call("/functions/v1/verify-proof", member, submit).data.verified,
      true,
    );
    assert.equal(rpc("submit_report", member, submit).data, id);
    assert.equal(rpc("submit_report", member, submit).data, id);
    const visible = (person) =>
      rpc("spiral", person, {}).data.photos.some((photo) => photo.key === id);
    assert.equal(visible(member), false);
    const review = {
      report_id: id,
      decision: "approved",
      expected_points: 72,
      allow_photo: scenario.publish,
    };
    assert.equal(rpc("review_report", other, review).status, 403);
    assert.equal(rpc("review_report", founder, review).data, 72);
    assert.equal(
      rpc("review_report", founder, { ...review, allow_photo: true }).data,
      72,
    );
    assert.equal(visible(undefined), scenario.guestVisible);
    assert.equal(visible(member), scenario.memberVisible);
    assert.equal(
      call("/storage/v1/object/jawl-proof/" + proof, other, {}, "GET").status,
      403,
    );
  }
  assert.equal(rpc("my_wallet", member, {}).data.assets[0].balance, "333");
  assert.equal(
    rpc("my_wallet", member, {}).data.activity.filter(
      (row) => row.type === "reward",
    ).length,
    4,
  );
  assert.equal(call("/rest/v1/reports", other, {}, "GET").data.length, 0);
  const publicReport = state.reports[0];
  rpc("withdraw_photo", member, { report_id: publicReport.id });
  assert.equal(rpc("spiral", undefined, {}).data.photos.length, 1);
  assert.equal(rpc("my_wallet", member, {}).data.assets[0].balance, "333");
});

test("old demo receipts retain their evidence and the twelve-upload quota renews by UTC day", () => {
  const state = initialState();
  const owner = people[1];
  const prefix = "00000000-0000-0000-0000-000000000001/";
  const pathFor = (n) =>
    prefix + "b1000000-0000-4000-8000-" + String(n).padStart(12, "0") + ".jpg";
  state.uploads = {};
  state.reports = [];
  for (let i = 1; i <= 12; i++) {
    state.uploads[pathFor(i)] = {
      owner: owner.id,
      jpeg: "preserved",
      verified: true,
    };
    state.reports.push({
      proof: pathFor(i),
      submitted_at: "2020-12-18T12:00:00Z",
    });
  }
  const upload = (n) =>
    reportApi({
      state,
      path: "/storage/v1/object/jawl-proof/" + pathFor(n),
      method: "POST",
      body: { jpeg: "new" },
      person: owner,
      save() {},
      json: () => true,
    });
  for (let i = 13; i <= 24; i++) assert.equal(upload(i), true);
  assert.throws(() => upload(25), /Demo photo limit/);
  assert.equal(state.uploads[pathFor(1)].jpeg, "preserved");
  assert.equal(
    state.uploads[pathFor(1)].uploaded_at,
    state.reports[0].submitted_at,
  );
  assert.equal(Object.keys(state.uploads).length, 24);
});

test("independent legacy action caps still block over-limit approval after a valid estimate", () => {
  const [founder, member] = people;
  const state = initialState();
  const args = {
    state,
    method: "POST",
    query: new URLSearchParams(),
    save() {},
    json: (data) => data,
  };
  const [action] = catalogApi({
    ...args,
    person: member,
    method: "GET",
    path: "/rest/v1/action_versions",
  });
  state.actions = [
    { ...action, definition: { ...action.definition, dailyCap: 50 } },
  ];
  const id = "b1000000-0000-4000-8000-000000000099";
  state.uploads = {
    ["00000000-0000-0000-0000-000000000001/" + id + ".jpg"]: {
      owner: member.id,
      verified: true,
    },
  };
  const submit = reportApi({
    ...args,
    person: member,
    path: "/rest/v1/rpc/submit_report",
    body: {
      a: action.action_id,
      v: 1,
      inputs: { x1: 2 },
      description: "Synthetic",
      share_members: false,
      share_guests: false,
      request_id: id,
    },
  });
  assert.equal(submit, id);
  assert.equal(state.reports[0].estimate.points, "72");
  assert.throws(
    () =>
      reportApi({
        ...args,
        person: founder,
        path: "/rest/v1/rpc/review_report",
        body: {
          report_id: id,
          decision: "approved",
          expected_points: "72",
          publish_photo: false,
        },
      }),
    /daily reward limit/,
  );
  assert.equal(state.reports[0].status, "pending");
  assert.equal(state.reports[0].points, undefined);
});
