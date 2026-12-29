const HOUR = 3600;
const within = async (db, limits) => {
  for (const [k, max] of limits)
    if ((await db.rpc("rate_ok", { k, max, secs: HOUR })).data !== true) return false;
  return true;
};
// A lost reply reaches supabase-js as an error value. The password may have changed.
const lost = (e) => e?.name === "AuthRetryableFetchError" || e?.status === 0 || e?.status >= 500;

/** Sets the password of a login whose code or request was already spent. */
async function change(db, user, password, refused) {
  let result;
  try {
    result = await db.auth.admin.updateUserById(user, { password });
  } catch {
    // A lost acknowledgement leaves the password state uncertain.
  }
  // Close logins made with the old password during the update, even if it failed.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const revoked = await db.rpc("revoke_sessions", { u: user });
      if (!revoked.error) {
        if (!result || lost(result.error)) return [503, "recovery_uncertain"];
        return result.error ? [500, refused] : [200, "password_changed"];
      }
    } catch {
      // Revocation is idempotent.
    }
  }
  return [503, "recovery_uncertain"];
}

export async function recover(b, ip, db, human) {
  const u = String(b?.username ?? "").toLowerCase(), pw = b?.password, step = b?.step ?? "code";
  const named = /^[a-z0-9_]{3,30}$/.test(u);
  const typed = typeof pw === "string" && pw.length >= 10 && pw.length <= 256;
  const keyed = typeof b?.key === "string" && /^[a-f0-9]{64}$/.test(b.key);
  const valid = {
    code: named && typed && typeof b?.code === "string" && b.code.length <= 64,
    request: named && keyed,
    finish: typed && keyed,
  };
  if (!Object.hasOwn(valid, step) || !valid[step]) return [400, "invalid_input"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  const shared = ip === "unknown";
  if (step === "request") {
    if (!(await within(db, [["recq-ip:" + ip, shared ? 60 : 5], ["recq-user:" + u, 20]]))) return [429, "try_later"];
    const { data, error } = await db.rpc("start_recovery", { uname: u, key: b.key });
    return error || !data ? [503, "try_later"] : [200, data];
  }
  if (step === "finish") {
    // No limit per member: the key cannot be guessed and a stranger must not block its owner.
    if (!(await within(db, [["recf-ip:" + ip, shared ? 60 : 20]]))) return [429, "try_later"];
    const { data, error } = await db.rpc("finish_recovery", { key: b.key });
    if (error) return [503, "try_later"];
    return data ? change(db, data, pw, "recovery_restart") : [400, "recovery_waiting"];
  }
  if (!(await within(db, [["rec-ip:" + ip, shared ? 60 : 5], ["rec-user:" + u, 5]]))) return [429, "try_later"];
  const { data, error } = await db.rpc("use_recovery_code", { uname: u, code: b.code });
  if (error || !data) return [400, "recovery_failed"];
  return change(db, data, pw, "recovery_failed_use_another_code");
}
