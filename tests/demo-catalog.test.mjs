import assert from "node:assert/strict";
import test from "node:test";
import { catalogApi } from "../demo/catalog.mjs";
import { reportApi } from "../demo/reporting.mjs";
import { discoveryApi } from "../demo/discovery.mjs";
import { initialState, people } from "../demo/seed.mjs";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";

test("a new global rate and published action affect only future estimates", () => {
  const state = initialState();
  const [founder, member] = people;
  const bodyFor = (endpoint, person, body = {}, read = false) => {
    const args = {
      state,
      path: "/rest/v1/" + (read ? "" : "rpc/") + endpoint,
      method: read ? "GET" : "POST",
      person,
      body,
      query: new URLSearchParams(read ? "published=eq.true" : ""),
      save() {},
      json: (data, status = 200) => ({ data, status }),
    };
    return catalogApi(args) || discoveryApi(args) || reportApi(args);
  };
  const initial = bodyFor("action_versions", member, {}, true).data[0];
  const request_id = "c3000000-0000-4000-8000-000000000001";
  const discoveryId = "c3000000-0000-4000-8000-000000000002";
  state.uploads = Object.fromEntries(
    [request_id, discoveryId].map((id) => [
      COMMUNITY + "/" + id + ".jpg",
      { owner: member.id, verified: true },
    ]),
  );
  const update = { a: initial.action_id, v: 1, inputs: { x1: 2 } };
  bodyFor("submit_report", member, {
    ...update,
    request_id,
    description: "Fixture",
    share_members: false,
    share_guests: false,
  });
  bodyFor("submit_discovery", member, {
    request_id: discoveryId,
    description: "Fixture",
  });
  assert.equal(
    bodyFor("publish_currency", founder, {
      expected: 1,
      confirmed: true,
      new_rate: "2000",
    }).data,
    2,
  );
  assert.equal(bodyFor("estimate_action", member, update).data.points, "36");
  assert.equal(
    bodyFor("review_quote", founder, { report_id: request_id }).data,
    72,
  );
  assert.equal(
    bodyFor("discovery_quote", founder, {
      event_id: discoveryId,
      energy: "27000",
      expected: 1,
    }).data,
    "27",
  );
  const d = { ...initial.definition, formula: ["*", "x1", 72000] };
  const version = {
    a: initial.action_id,
    d,
    inputs: update.inputs,
    expected_version: 1,
    publish: false,
  };
  assert.equal(bodyFor("preview_action", founder, version).data.points, "72");
  assert.throws(
    () =>
      bodyFor("preview_action", founder, {
        ...version,
        d: { ...d, formula: ["/", "x1", 0] },
      }),
    /Invalid calculation/,
  );
  assert.equal(bodyFor("save_action", founder, version).data, 2);
  assert.equal(bodyFor("action_versions", member, {}, true).data[0].version, 1);
  assert.equal(
    bodyFor("save_action", founder, {
      ...version,
      publish: true,
      expected_version: 2,
    }).data,
    3,
  );
  assert.equal(bodyFor("action_versions", member, {}, true).data[0].version, 3);
  assert.equal(
    bodyFor("estimate_action", member, { ...update, v: 3 }).data.points,
    "72",
  );
  assert.equal(
    bodyFor("review_quote", founder, { report_id: request_id }).data,
    72,
  );
});
