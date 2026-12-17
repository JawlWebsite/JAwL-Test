import { COMMUNITY } from "../_shared/community.js";
export { COMMUNITY };
export async function register(b, ip, db, human) {
  const u = String(b?.username ?? "").toLowerCase(), name = String(b?.displayName ?? "").trim(), pw = String(b?.password ?? "");
  if (!/^[a-z0-9_]{3,30}$/.test(u) || !name || name.length > 60 || typeof b?.password !== "string" || pw.length < 10 || pw.length > 256 || b?.acceptedRules !== true || !Number.isSafeInteger(b.acceptedVersion) || b.acceptedVersion < 0 || (b.reason ?? "").length > 500) return [400, "invalid_input"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  const limit = await db.rpc("rate_ok", { k: "reg:" + ip, max: ip === "unknown" ? 60 : 5, secs: 3600 });
  if (limit.data !== true) return [429, "try_later"];
  const { data, error } = await db.auth.admin.createUser({ email: `${u}@users.jawl.invalid`, password: pw, email_confirm: true, app_metadata: { jawl_community: COMMUNITY } });
  if (error) return [400, "registration_failed"];
  const args = { c: COMMUNITY, auth_id: data.user.id, uname: u, dname: name, invite: b.invite ?? null,
    accepted: true, accepted_version: b.acceptedVersion, reason: b.reason ?? null };
  // A timeout can follow a commit. Reconcile using only this newly-created UID.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await db.rpc("register_username", args);
      if (!result.error && ["pending", "active"].includes(result.data)) return [200, result.data];
    } catch {
      // The user can still authenticate and complete their application.
    }
  }
  return [400, "registration_failed"];
}
