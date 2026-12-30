import assert from "node:assert/strict";
import test from "node:test";
import { initialState, people } from "../demo/seed.mjs";
import {
  balanceUnits,
  demoAsset,
  transferActivity,
  walletApi,
} from "../demo/wallet.mjs";

test("a confirmed demo transfer debits and credits exact units once across reloads", () => {
  const [, yael, amir] = people;
  let state = initialState();
  const body = {
    a: demoAsset,
    recipient: amir.id,
    amt: "5.125",
    request_id: "c1000000-0000-4000-8000-000000000001",
    reason: "Thanks",
  };
  const call = (path, data) =>
    walletApi({
      path: "/rest/v1/rpc/" + path,
      method: "POST",
      person: yael,
      state,
      body: data,
      save() {},
      json: (data, status = 200) => ({ data, status }),
    });
  assert.equal(
    call("find_recipient", { username_query: " AMIR_DEMO " }).data[0]
      .profile_id,
    amir.id,
  );
  assert.equal(call("find_recipient", { username_query: "שקד" }).data[0].profile_id, amir.id);
  assert.deepEqual(call("find_recipient", { username_query: "אמ" }).data, []);
  assert.deepEqual(call("find_recipient", { username_query: "yael" }).data, []);
  assert.equal(call("transfer", { ...body, amt: "46" }).status, 400);
  assert.equal(call("transfer", { ...body, recipient: yael.id }).status, 400);
  assert.equal(call("transfer", { ...body, reason: " " }).status, 400);
  assert.equal(call("transfer", { ...body, with_photo: true }).status, 400);
  const receipt = call("transfer", body).data;
  state = JSON.parse(JSON.stringify(state));
  assert.equal(call("transfer", { ...body, amt: "5.125" }).data, receipt);
  assert.equal(call("transfer", { ...body, amt: "5" }).status, 400);
  assert.equal(call("transfer", { ...body, reason: "Other" }).status, 400);
  assert.equal(transferActivity(state, amir).at(-1).reason, "Thanks");
  assert.equal(balanceUnits(state, yael), 39875);
  assert.equal(balanceUnits(state, amir), 35125);
  assert.equal(state.transfers.length, 1);
  assert.equal(
    transferActivity(state, amir).at(-1).counterparty.en,
    "Yael Rimon",
  );
  assert.equal(
    transferActivity(state, yael).at(-1).counterparty.he,
    "אמיר שקד",
  );
  for (let i = 0; i < 17; i++) assert.equal(call("find_recipient", { username_query: "demo" }).status, 200);
  assert.equal(call("find_recipient", { username_query: "demo" }).status, 400);
  assert.equal(state.recipientSearchWindows[`${yael.id}:day:${new Date().toISOString().slice(0, 10)}`], 20);
});
