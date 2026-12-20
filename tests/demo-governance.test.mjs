import assert from "node:assert/strict";
import test from "node:test";
import { governanceApi } from "../demo/governance.mjs";
import { initialState, people } from "../demo/seed.mjs";

test("proposal publication freezes weights and closes only after the deadline", () => {
  let state = initialState();
  const [founder, member, peer, , , ,] = people;
  const call = (endpoint, person, body = {}, read = false) =>
    governanceApi({
      path: "/rest/v1/" + (read ? "" : "rpc/") + endpoint,
      method: read ? "GET" : "POST",
      person,
      body,
      state,
      save() {},
      json: (data, status = 200) => ({ data, status }),
    });
  const p = "e2000000-0000-4000-8000-000000000001";
  const draft = {
    proposal_id: p,
    title: "Seed swap",
    category: "Garden",
    description: "Exchange seed packets",
    rationale: "Reuse surplus",
    submit: true,
  };
  assert.equal(call("propose", member, draft).data, p);
  assert.equal(
    call("proposals", peer, {}, true).data.some((row) => row.id === p),
    false,
  );
  assert.equal(
    call("review_proposal", peer, { p, decision: "published" }).status,
    400,
  );
  assert.equal(
    call("review_proposal", founder, { p, decision: "published" }).status,
    200,
  );
  assert.equal(
    call("review_proposal", founder, { p, decision: "voting" }).status,
    200,
  );
  assert.equal(call("tally", member, { p }).data.mine, 45);
  state.transfers = [{ from: member.id, to: peer.id, units: 15000 }];
  state = JSON.parse(JSON.stringify(state));
  assert.equal(call("tally", member, { p }).data.mine, 45);
  assert.equal(call("vote", member, { p, choice: true }).status, 200);
  assert.equal(call("vote", peer, { p, choice: false }).status, 200);
  assert.equal(call("tally", member, { p }).data.support, 60);
  assert.equal(call("close_vote", member, { p }).status, 400);
  state.governance.proposals[0].deadline = "2000-01-01T00:00:00Z";
  assert.equal(call("vote", member, { p, choice: false }).status, 400);
  assert.equal(call("close_vote", member, { p }).status, 200);
  assert.equal(state.governance.proposals[0].passed, true);
});
