import assert from "node:assert/strict";
import test from "node:test";
import { initialState, people } from "../demo/seed.mjs";
import { reportApi } from "../demo/reporting.mjs";
import { noticeApi, notify } from "../demo/notifications.mjs";

test("member profile cards and read state remain scoped to their intended viewers", () => {
  let state = initialState();
  const [, yael, amir] = people;
  const payload = (path, person, body = {}, method = "POST") => ({
    state,
    path,
    method,
    person,
    body,
    query: new URLSearchParams(),
    save() {},
    json: (data, status = 200) => ({ data, status }),
  });
  const feed = (person) =>
    reportApi(payload("/rest/v1/rpc/spiral", person)).data.photos;
  assert.ok(
    feed(amir).filter((photo) => photo.profile?.id === "demo-profile-yael")
      .length >= 2,
  );
  assert.ok(
    feed(undefined).every(
      (photo) => !("profile" in photo) && !("name" in photo),
    ),
  );
  notify(state, yael.id, "transfer", "transfer-1");
  notify(state, yael.id, "transfer", "transfer-1");
  const inbox = (person) =>
    noticeApi(payload("/rest/v1/notifications", person, {}, "GET")).data;
  assert.equal(inbox(amir).length, 0);
  assert.equal(inbox(yael).length, 1);
  const n = inbox(yael)[0].id;
  assert.equal(
    noticeApi(payload("/rest/v1/rpc/read_notice", amir, { n })).status,
    403,
  );
  assert.equal(
    noticeApi(payload("/rest/v1/rpc/read_notice", yael, { n })).status,
    200,
  );
  state = JSON.parse(JSON.stringify(state));
  assert.ok(inbox(yael)[0].read_at);
});
