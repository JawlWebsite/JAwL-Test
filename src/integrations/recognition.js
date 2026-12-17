// Inputs to this pure boundary check must be authenticated by a trusted
// adapter. It never writes a measurement, casts a vote or awards points.
export function reviewActivity(event, trust, existing) {
  const text = (s) => typeof s === "string" && s.length > 0 && s.length <= 128;
  const timestamp = (s) =>
    text(s) && Number.isFinite(Date.parse(s)) && s.endsWith("Z");
  const p = event?.payload;
  if (
    event?.version !== 1 ||
    event.type !== "activity.verified" ||
    ![
      event.id,
      event.source,
      event.communityId,
      event.branchId,
      event.entityId,
      event.correlationId,
      event.idempotencyKey,
      p?.unit,
      p?.method,
      p?.verifiedBy,
      p?.consentId,
    ].every(text) ||
    !timestamp(event.occurredAt) ||
    !timestamp(p.verifiedAt) ||
    !Number.isFinite(p.quantity) ||
    p.quantity <= 0
  )
    throw Error("invalid activity");
  if (
    !trust?.enabled ||
    event.source !== trust.source ||
    event.communityId !== trust.community ||
    event.branchId !== trust.branch ||
    p.unit !== trust.unit ||
    p.verifiedBy !== trust.authority ||
    p.quantity > trust.limit ||
    !Number.isFinite(trust.limit) ||
    !trust.consents.has(p.consentId)
  )
    throw Error("not authorized");
  const key = JSON.stringify([
    event.source,
    event.communityId,
    event.branchId,
    event.idempotencyKey,
  ]);
  if (existing.has(key)) throw Error("duplicate event");
  return Object.freeze({
    key,
    source: event.source,
    community: event.communityId,
    branch: event.branchId,
    originalId: event.id,
    entity: event.entityId,
    occurredAt: event.occurredAt,
    method: p.method,
    quantity: p.quantity,
    unit: p.unit,
    authority: p.verifiedBy,
    verifiedAt: p.verifiedAt,
    consent: p.consentId,
    policy: trust.version,
  });
}
