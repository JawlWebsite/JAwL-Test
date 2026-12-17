export async function recover(b, ip, db, human) {
  const u = String(b?.username ?? "").toLowerCase(), pw = String(b?.password ?? "");
  if (!u || pw.length < 10) return [400, "invalid_input"];
  for (const k of ["rec-ip:" + ip, "rec-user:" + u])
    if ((await db.rpc("rate_ok", { k, max: 5, secs: 3600 })).data !== true) return [429, "try_later"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  const { data } = await db.rpc("use_recovery_code", { uname: u, code: String(b.code ?? "") });
  if (!data) return [400, "recovery_failed"];
  const r = await db.auth.admin.updateUserById(data, { password: pw });
  await db.rpc("revoke_sessions", { u: data }); // again: closes logins made with the old password meanwhile
  return r.error ? [500, "recovery_failed_use_another_code"] : [200, "password_changed"];
}
