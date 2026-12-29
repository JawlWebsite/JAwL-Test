import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { serverKey } from "../_shared/keys.ts";
import { clientAddress, readBody } from "./request.js";

export const human = async (token: string, ip: string) => {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: Deno.env.get("TURNSTILE_SECRET")!, response: token });
  if (ip !== "unknown") body.set("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", body, signal: AbortSignal.timeout(8000)
  });
  const check = await r.json();
  return r.ok && check.success === true && check.hostname === new URL(Deno.env.get("ALLOWED_ORIGIN")!).hostname;
};

export const serve = (fn: Function) => Deno.serve(async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN")!,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store"
  };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response(null, { status: 405, headers });
  const input = await readBody(req).catch(() => null);
  if (!input) return Response.json({ result: "invalid_input" }, { status: 400, headers });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey());
    const ip = clientAddress(req.headers, Deno.env.get("JAWL_PROXY_KEY"));
    const [status, result] = await fn(input, ip, db, human);
    return Response.json({ result }, { status, headers });
  } catch {
    return Response.json({ result: "try_later" }, { status: 503, headers });
  }
});
