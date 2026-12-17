export const COMMUNITY = "00000000-0000-0000-0000-000000000001";
export async function register(b, ip, db, human) {
  const u = String(b?.username ?? "").toLowerCase(), name = String(b?.displayName ?? "").trim(), pw = String(b?.password ?? "");
  if (!/^[a-z0-9_]{3,30}$/.test(u) || !name || name.length > 60 || pw.length < 10 || b?.acceptedRules !== true) return [400, "invalid_input"];
  const limit = await db.rpc("rate_ok", { k: "reg:" + ip, max: 5, secs: 3600 });
  if (limit.data !== true) return [429, "try_later"];
  if (!(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  const { data, error } = await db.auth.admin.createUser({ email: `${u}@users.jawl.invalid`, password: pw, email_confirm: true });
  if (error) return [400, "registration_failed"];
  let r;
  try { r = await db.rpc("register_profile", { c: COMMUNITY, auth_id: data.user.id, uname: u, dname: name, invite: b.invite ?? null }); }
  catch (e) { r = { error: e }; }
  if (!r.error) return [200, r.data];
  const del = await db.auth.admin.deleteUser(data.user.id);
  if (del.error) console.error("orphan auth user", data.user.id);
  return [400, "registration_failed"];
}
