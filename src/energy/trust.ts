import { C, must, sb } from "../api";

/* The permissions the Founder can give a member. The server holds the same list in
   0061_member_trust.sql. Another one is one more entry here and one more value there. */
export const permissions = [
  { key: "approve", label: "trustApprove", help: "trustApproveHelp" },
  { key: "issue", label: "trustIssue", help: "trustIssueHelp" },
  { key: "photo", label: "trustPhoto", help: "trustPhotoHelp" },
] as const;
export type Permission = (typeof permissions)[number]["key"];
export type Grant = {
  profile_id: string;
  version: number;
  permissions: Permission[];
  created_at: string;
};

/** Every change, latest first. The Founder reads all members, a member their own. */
export async function readTrust(): Promise<Grant[]> {
  const rows = await must(
    sb
      .from("trust_grants")
      .select("profile_id,version,permissions,created_at")
      .eq("community_id", C)
      .order("version", { ascending: false }),
  );
  return Array.isArray(rows) ? (rows as Grant[]) : [];
}
export const latest = (grants: Grant[], profile: string) =>
  grants.find((grant) => grant.profile_id === profile);
