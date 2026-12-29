import { createClient } from "@supabase/supabase-js";
import { useEffect, useRef } from "react";
export { COMMUNITY as C } from "../supabase/functions/_shared/community.js";
export const sb = createClient(
  import.meta.env.VITE_SUPABASE_URL || "http://localhost",
  import.meta.env.VITE_SUPABASE_ANON_KEY || "missing",
  { auth: { flowType: "pkce", detectSessionInUrl: false } },
);
/** Checks a password without touching the member's own session. */
export const isPassword = async (
  email: string,
  password: string,
  captchaToken: string,
) => {
  const probe = createClient(
    import.meta.env.VITE_SUPABASE_URL || "http://localhost",
    import.meta.env.VITE_SUPABASE_ANON_KEY || "missing",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "password-check",
      },
    },
  );
  await must(
    probe.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    }),
  );
  await probe.auth.signOut({ scope: "local" }).catch(() => {});
};
export const here = () => location.origin + location.pathname;
export const email = (u: string) =>
  `${u.trim().toLowerCase()}@users.jawl.invalid`;
export const errorKey = async (e: any) => {
  const code =
    (await e?.context?.json?.().catch(() => null))?.result ?? e?.code;
  return [
    "invalid_input",
    "try_later",
    "bot_check_failed",
    "registration_failed",
    "recovery_failed",
    "recovery_failed_use_another_code",
    "recovery_uncertain",
    "recovery_waiting",
    "recovery_restart",
    "invalid_credentials",
    "captcha_failed",
    "weak_password",
    "same_password",
  ].includes(code)
    ? code
    : e?.status === 429
      ? "try_later"
      : "error";
};
export async function must<T extends { error: any; data: any }>(
  p: PromiseLike<T>,
) {
  const r = await p;
  if (r.error) throw r.error;
  return r.data;
}
export function Captcha({ on }: { on: (t: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let widget: string | undefined;
    const draw = () => {
      if (el.current)
        widget = (window as any).turnstile.render(el.current, {
          sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
          callback: on,
          size: "flexible",
          "expired-callback": () => on(""),
        });
    };
    let script = document.querySelector<HTMLScriptElement>(
      "script[data-turnstile]",
    );
    if ((window as any).turnstile) draw();
    else {
      if (!script) {
        script = document.createElement("script");
        script.dataset.turnstile = "true";
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        document.head.append(script);
      }
      script.addEventListener("load", draw);
    }
    return () => {
      script?.removeEventListener("load", draw);
      if (widget !== undefined) (window as any).turnstile.remove(widget);
    };
  }, [on]);
  return <div ref={el} />;
}
