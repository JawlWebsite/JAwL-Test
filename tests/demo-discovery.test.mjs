import assert from "node:assert/strict";
import test from "node:test";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";
import {
  discoveryApi,
  discoveryPhotos,
  discoveryCredits,
} from "../demo/discovery.mjs";
import { reportApi } from "../demo/reporting.mjs";
import { initialState, people } from "../demo/seed.mjs";

test("Discovery preserves independent publication and grants a single pinned reward", () => {
  let state = initialState();
  const [founder, assessor, , , , contributor] = people;
  const request = (name, person, body, tableQuery) => {
    const path = "/rest/v1/" + (tableQuery ? name : "rpc/" + name);
    const args = {
      path,
      method: tableQuery ? "GET" : "POST",
      person,
      body,
      query: new URLSearchParams(tableQuery),
      state,
      save() {},
      json: (data, status = 200) => ({ data, status }),
    };
    return discoveryApi(args) || reportApi(args);
  };
  assert.equal(
    discoveryPhotos(state, assessor).some((p) => p.assessment === "pending"),
    true,
  );
  const ids = [
    "d4000000-0000-4000-8000-000000000001",
    "d4000000-0000-4000-8000-000000000002",
  ];
  state.uploads = Object.fromEntries(
    ids.map((id) => [
      COMMUNITY + "/" + id + ".jpg",
      { owner: contributor.id, verified: true },
    ]),
  );
  const calculation = {
    formula: "15 × 1800",
    measurements: "1800 s",
    assumptions: "15 W saved",
    references: "Fixture meter",
  };
  for (const id of ids) {
    const submit = {
      request_id: id,
      description: "Air drying",
      share_members: true,
      share_guests: true,
    };
    assert.equal(request("submit_discovery", assessor, submit).status, 403);
    assert.equal(request("submit_discovery", contributor, submit).data, id);
    assert.equal(request("submit_discovery", contributor, submit).data, id);
    assert.equal(
      discoveryPhotos(state).some((p) => p.key === id),
      false,
    );
    assert.equal(
      request("review_discovery_photo", founder, {
        event_id: id,
        why: "No personal details",
        approve: true,
      }).status,
      200,
    );
    assert.equal(
      discoveryPhotos(state).find((p) => p.key === id).assessment,
      "pending",
    );
  }
  const [first, second] = ids;
  const question = "d4000000-0000-4000-8000-000000000003";
  const estimate = "d4000000-0000-4000-8000-000000000004";
  assert.equal(
    request("submit_assessment", assessor, {
      photo: first,
      kind: "question",
      request_id: question,
      evidence: { question: "How long?" },
    }).data,
    question,
  );
  assert.equal(
    request("answer_assessment", assessor, {
      a: question,
      body: "Half an hour",
    }).status,
    403,
  );
  assert.equal(
    request("answer_assessment", contributor, {
      a: question,
      body: "Half an hour",
    }).status,
    200,
  );
  assert.equal(
    request("submit_assessment", assessor, {
      photo: first,
      kind: "estimate",
      request_id: estimate,
      joules: "27000",
      evidence: calculation,
    }).data,
    estimate,
  );
  assert.equal(
    request("energy_assessments", undefined, {}, { photo_key: "eq." + first })
      .data.length,
    0,
  );
  assert.equal(
    request(
      "energy_assessments",
      founder,
      {},
      { photo_key: "eq." + first },
    ).data.find((a) => a.id === question).assessment_answers.answer,
    "Half an hour",
  );
  const approval = {
    event_id: first,
    decision: "approved",
    why: "Reviewed baseline",
    sources: [estimate],
    calculation,
    expected: 1,
    boundary: "electricity",
    energy: "27000",
    expected_points: "27",
  };
  assert.equal(request("discovery_quote", founder, approval).data, "27");
  assert.equal(request("decide_energy", assessor, approval).status, 403);
  assert.equal(request("decide_energy", founder, approval).data, "27");
  state = JSON.parse(JSON.stringify(state));
  assert.equal(request("decide_energy", founder, approval).data, "27");
  assert.equal(
    request("decide_energy", founder, { ...approval, why: "Changed decision" })
      .status,
    403,
  );
  assert.equal(
    request("decide_energy", founder, {
      event_id: second,
      decision: "undetermined",
      why: "Insufficient measurements",
      sources: [],
    }).status,
    200,
  );
  const photos = discoveryPhotos(state);
  assert.equal(photos.find((p) => p.key === second).assessment, "undetermined");
  assert.equal(photos.find((p) => p.key === second).points, null);
  assert.equal(photos.find((p) => p.key === first).joules, "27000");
  assert.equal(discoveryCredits(state).length, 1);
  const wallet = request("my_wallet", contributor, {}).data;
  assert.equal(wallet.assets[0].balance, "27");
  assert.equal(wallet.activity.length, 1);
  assert.equal(
    request("withdraw_discovery", contributor, { event_id: first }).status,
    200,
  );
  assert.equal(
    discoveryPhotos(state).some((p) => p.key === first),
    false,
  );
  assert.equal(
    request("my_wallet", contributor, {}).data.assets[0].balance,
    "27",
  );
});
