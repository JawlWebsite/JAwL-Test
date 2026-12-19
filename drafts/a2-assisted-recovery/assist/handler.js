// DRAFT Edge handler for Founder-assisted recovery. Service role; CAPTCHA and rate limits first.
export const COMMUNITY = "00000000-0000-0000-0000-000000000001";
const NAME = /^[a-z0-9_]{3,30}$/;
export async function assist(b, ip, db, human) {
  const action = b?.action, u = String(b?.username ?? "").toLowerCase();
  if (!NAME.test(u) || (action !== "request" && action !== "redeem")) return [400, "invalid_input"];
  if (action === "request" && (typeof (b.note ?? "") !== "string" || (b.note ?? "").length > 500 ||
      typeof (b.phrase ?? "") !== "string" || (b.phrase ?? "").length > 128)) return [400, "invalid_input"];
  if (action === "redeem" && (typeof b.token !== "string" || !/^[0-9a-f]{32}$/.test(b.token) ||
      typeof b.password !== "string" || b.password.length < 10 || b.password.length > 256)) return [400, "invalid_input"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  for (const [k, max] of [[`asst-ip:${ip}:${action}`, ip === "unknown" ? 60 : 5], [`asst-user:${u}:${action}`, 3]]) {
    if ((await db.rpc("rate_ok", { k, max, secs: 3600 })).data !== true) return [429, "try_later"];
  }
  if (action === "request") {
    const r = await db.rpc("request_recovery", { c: COMMUNITY, uname: u, note: b.note ?? "", phrase: b.phrase || null });
    return r.error ? [503, "try_later"] : [200, "received"]; // same answer for unknown, ineligible, duplicate and accepted
  }
  const { data, error } = await db.rpc("redeem_recovery", { c: COMMUNITY, uname: u, token: b.token });
  if (error || !data) return [400, "recovery_failed"];
  let result;
  try { result = await db.auth.admin.updateUserById(data, { password: b.password }); } catch { /* uncertain */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const revoked = await db.rpc("revoke_sessions", { u: data });
      if (!revoked.error) {
        if (!result) return [503, "recovery_uncertain"];
        return result.error ? [500, "recovery_failed_ask_founder_again"] : [200, "password_changed"];
      }
    } catch { /* revocation is idempotent */ }
  }
  return [503, "recovery_uncertain"];
}
