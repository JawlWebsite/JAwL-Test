// Supabase replaces the anon and service_role keys with publishable and secret
// keys. Both are read, so a function works before and after a project moves.
function pick(current: string, legacy: string) {
  const keys = JSON.parse(Deno.env.get(current) || "{}");
  return (keys.default ?? Deno.env.get(legacy)) as string;
}
export const publicKey = () =>
  pick("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
export const serverKey = () =>
  pick("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");

/** The caller's own login. A publishable key in its place is not a token. */
export const login = (authorization: string | null) =>
  /^Bearer sb_/i.test(authorization ?? "") ? null : authorization;
