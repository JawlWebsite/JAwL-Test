import { createClient } from "npm:@supabase/supabase-js@2";
export const human = async (token: string, ip: string) => {
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST",
    body: new URLSearchParams({ secret: Deno.env.get("TURNSTILE_SECRET")!, response: token ?? "", remoteip: ip }) });
  return (await r.json()).success === true;
};
export const serve = (fn: Function) => Deno.serve(async (req) => {
  const headers = { "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN")!, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const [status, result] = await fn(await req.json().catch(() => null), ip, db, human);
  return Response.json({ result }, { status, headers });
});
