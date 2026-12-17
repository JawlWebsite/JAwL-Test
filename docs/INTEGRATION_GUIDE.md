# JAwL Connect

No external partner or inbound event endpoint is enabled. The single-community pilot uses internal APIs. An adapter translates a verified external record to the versioned Envelope in src/integrations/contracts.ts. The pure reviewActivity function checks the current trust policy and returns a limited provenance record. Its caller must first authenticate the source and independently verify authority, event signature, subject ownership, freshness and consent. Never construct trust from the event itself.

The synthetic fixture in tests/connect.test.mjs uses kilograms of compost. It exercises invalid input, attribution, revocation, duplicates and privacy filtering without contacting another system. No conversion to energy or voting power occurs. A new adapter needs development and review. Supported adapter settings would be managed by the founder, with credentials in server storage.

## Future delivery contract

Store event and outbox record in one database transaction. Use a unique constraint on source, community, branch and idempotency key and also verify the original event identifier. Reject conflicting duplicates. Recheck source trust and explicit consent before each delivery. Retry transient failures with bounded exponential backoff, jitter and a manual queue for exhausted retries. Acknowledge only after durable consumption. Preserve provenance and correlation IDs. Never put credentials or unrestricted profile data in payloads. Use a revocation audit trail and block subsequent deliveries without erasing prior history.

The current Set-based duplicate test has no durability. The contracts do not implement a delivery queue, settlement, recognition policy evaluator, verified consent registry or production identity linking. Lira Shapira is only an example in the specification.
