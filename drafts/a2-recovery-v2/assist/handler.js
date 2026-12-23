// DRAFT v2 Edge handler. The Founder never touches a credential: ownership = signature with a key only the member holds.
export const COMMUNITY = "00000000-0000-0000-0000-000000000001";
const NAME = /^[a-z0-9_]{3,30}$/, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, B64 = /^[A-Za-z0-9+/=]{20,200}$/;
export const message = (requestId, nonce) => `jawl-recovery:v1:${requestId}:${nonce}`;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function verify(publicKeyB64, text, signatureB64, subtle = globalThis.crypto.subtle) {
  try {
    const key = await subtle.importKey("spki", bytes(publicKeyB64), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return (await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, bytes(signatureB64), new TextEncoder().encode(text))) === true;
  } catch { return false; }
}
export async function assist(b, ip, db, human) {
  const action = b?.action, u = String(b?.username ?? "").toLowerCase();
  if (!NAME.test(u) || !["request", "challenge", "redeem"].includes(action)) return [400, "invalid_input"];
  if (action === "redeem" && (!UUID.test(String(b.challenge_id)) || !B64.test(String(b.signature)) || typeof b.password !== "string" || b.password.length < 10 || b.password.length > 256)) return [400, "invalid_input"];
  // The challenge id is unguessable and single use, so redemption needs the signature, not a second CAPTCHA.
  if (action !== "redeem" && !(await human(b.captcha, ip))) return [400, "bot_check_failed"];
  for (const [k, max] of [[`asst-ip:${ip}:${action}`, ip === "unknown" ? 60 : 5], [`asst-user:${u}:${action}`, action === "redeem" ? 5 : 3]])
    if ((await db.rpc("rate_ok", { k, max, secs: 3600 })).data !== true) return [429, "try_later"];
  if (action === "request") {
    const r = await db.rpc("request_recovery", { c: COMMUNITY, uname: u });
    return r.error ? [503, "try_later"] : [200, "received"];
  }
  if (action === "challenge") {
    const r = await db.rpc("issue_recovery_challenge", { c: COMMUNITY, uname: u });
    if (r.error) return [503, "try_later"];
    const d = r.data; // same shape for every input; the public key never leaves the server
    return [200, d ? { challenge_id: d.challenge_id, request_id: d.request_id, nonce: d.nonce }
      : { challenge_id: crypto.randomUUID(), request_id: crypto.randomUUID(), nonce: crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "") }];
  }
  const got = await db.rpc("get_recovery_challenge", { ch: b.challenge_id });
  const ch = got.data;
  if (got.error || !ch || !(await verify(ch.public_key, message(ch.request_id, ch.nonce), b.signature))) return [400, "recovery_failed"];
  const used = await db.rpc("consume_recovery", { c: COMMUNITY, ch: b.challenge_id }); // proof consumed once; identity and membership re-checked under lock
  if (used.error) return [503, "recovery_uncertain"];
  if (!used.data) return [400, "recovery_failed"];
  let passwordOk = false, definite = true;
  try { const r = await db.auth.admin.updateUserById(used.data, { password: b.password }); passwordOk = !r.error; } catch { definite = false; }
  let sessionsOk = false;
  if (passwordOk) { try { sessionsOk = !(await db.rpc("revoke_sessions", { u: used.data })).error; } catch { sessionsOk = false; } }
  let fin;
  try { fin = await db.rpc("finish_recovery", { req: ch.request_id, password_ok: passwordOk, sessions_ok: sessionsOk }); } catch { fin = { error: 1 }; }
  if (fin.error) return [503, "recovery_uncertain"];
  if (fin.data === "completed") return [200, "password_changed"];
  if (fin.data === "revocation_pending") return [202, "password_changed_sessions_pending"];
  return definite ? [500, "recovery_failed_try_again"] : [503, "recovery_uncertain"];
}
