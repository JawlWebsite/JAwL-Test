import { createClient } from "@supabase/supabase-js";
import { useEffect, useRef } from "react";
export const C = "00000000-0000-0000-0000-000000000001";
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL || "http://localhost", import.meta.env.VITE_SUPABASE_ANON_KEY || "missing", { auth: { flowType: "pkce" } });
export const here = () => location.origin + location.pathname;
export const email = (u: string) => `${u.trim().toLowerCase()}@users.jawl.invalid`;
export const errorKey = async (e: any) => {
  const code = (await e?.context?.json?.().catch(() => null))?.result ?? e?.code;
  return ["invalid_input","try_later","bot_check_failed","registration_failed","recovery_failed","recovery_failed_use_another_code","recovery_uncertain","invalid_credentials","captcha_failed","weak_password"].includes(code) ? code : e?.status === 429 ? "try_later" : "error";
};
export async function must<T extends { error: any; data: any }>(p: PromiseLike<T>) { const r = await p; if (r.error) throw r.error; return r.data; }
export function Captcha({ on }: { on: (t: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const draw = () => (window as any).turnstile.render(el.current, { sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY, callback: on });
    if ((window as any).turnstile) return void draw();
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.onload = draw; document.head.append(s);
  }, []);
  return <div ref={el} />;
}
