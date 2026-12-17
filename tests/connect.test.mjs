import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewActivity } from "../src/integrations/recognition.js";

const fixture = {
  source: "fixture-garden",
  translate({ weight, id }) {
    const at = "2026-01-02T12:00:00Z";
    return {
      id,
      type: "activity.verified",
      version: 1,
      source: this.source,
      communityId: "mock",
      branchId: "compost",
      entityId: "record",
      occurredAt: at,
      correlationId: "c",
      idempotencyKey: id,
      payload: {
        method: "scale",
        quantity: weight,
        unit: "kg",
        verifiedBy: "fixture-scale",
        verifiedAt: at,
        consentId: "consent",
        extra: "unneeded",
      },
    };
  },
};
const trust = {
  source: fixture.source,
  enabled: true,
  community: "mock",
  branch: "compost",
  unit: "kg",
  authority: "fixture-scale",
  limit: 500,
  consents: new Set(["consent"]),
  version: 1,
};
const event = fixture.translate({ weight: 5, id: "event" });
test("retain approved provenance and reject retries", () => {
  const seen = new Set();
  const row = reviewActivity(event, trust, seen);
  assert.equal(row.originalId, event.id);
  assert.equal(row.unit, "kg");
  assert.equal(row.quantity, 5);
  assert.equal(row.policy, 1);
  assert.equal(row.source, fixture.source);
  assert.equal(row.extra, undefined);
  assert.equal(row.joules, undefined);
  seen.add(row.key);
  assert.throws(
    () => reviewActivity({ ...event, id: "retry" }, trust, seen),
    /duplicate/,
  );
});
test("reject untrusted source, branch, authority, unit or revoked consent", () => {
  for (const change of [
    { enabled: false },
    { community: "other" },
    { branch: "other" },
    { authority: "other" },
    { unit: "J" },
    { source: "other" },
    { consents: new Set() },
  ])
    assert.throws(
      () => reviewActivity(event, { ...trust, ...change }, new Set()),
      /authorized/,
    );
});
test("reject unsupported versions and invalid measurements", () => {
  for (const change of [
    { version: 2 },
    { occurredAt: "bad" },
    { payload: { ...event.payload, quantity: -3 } },
  ])
    assert.throws(
      () => reviewActivity({ ...event, ...change }, trust, new Set()),
      /invalid/,
    );
});
