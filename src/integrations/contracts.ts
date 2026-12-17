// Contracts only. No network listener, settlement or reward authority.
export interface Envelope<T> {
  id: string;
  type: string;
  version: 1;
  occurredAt: string;
  source: string;
  communityId: string;
  branchId: string;
  entityId: string;
  correlationId: string;
  idempotencyKey: string;
  payload: T;
}
export type Activity = {
  quantity: number;
  unit: string;
  method: string;
  verifiedBy: string;
  verifiedAt: string;
  consentId: string;
};
export interface Adapter<T> {
  readonly source: string;
  translate(input: T): Envelope<Activity>;
}
export interface RecognitionPolicy {
  version: number;
  sourceCommunity: string;
  destinationCommunity: string;
  sourceMetric: string;
  destinationMetric: string;
  method: string;
  limit: number;
  effectiveAt: string;
  authority: string;
  settlement: "disabled";
}
export interface DeliveryQueue<T> {
  enqueueInTransaction(event: Envelope<T>): Promise<void>;
  acknowledge(id: string): Promise<void>;
  retryAt(id: string, when: string): Promise<void>;
}
