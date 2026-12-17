export async function recover(b, ip, db, human) {
  const u = String(b?.username ?? "").toLowerCase(), pw = b?.password;
  if (!/^[a-z0-9_]{3,30}$/.test(u) || typeof pw !== "string" || pw.length < 10 || pw.length > 256 ||
      typeof b.code !== "string" || b.code.length > 64) return [400, "invalid_input"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  for (const [k, max] of [["rec-ip:" + ip, ip === "unknown" ? 60 : 5], ["rec-user:" + u, 5]]) {
    if ((await db.rpc("rate_ok", { k, max, secs: 3600 })).data !== true) return [429, "try_later"];
  }
  const { data, error } = await db.rpc("use_recovery_code", { uname: u, code: b.code });
  if (error || !data) return [400, "recovery_failed"];
  let result;
  try {
    result = await db.auth.admin.updateUserById(data, { password: pw });
  } catch {
    // A lost acknowledgement leaves the password state uncertain.
  }
  // Close logins made with the old password during the update, even if it failed.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const revoked = await db.rpc("revoke_sessions", { u: data });
      if (!revoked.error) {
        if (!result) return [503, "recovery_uncertain"];
        return result.error ? [500, "recovery_failed_use_another_code"] : [200, "password_changed"];
      }
    } catch {
      // Revocation is idempotent.
    }
  }
  return [503, "recovery_uncertain"];
}
