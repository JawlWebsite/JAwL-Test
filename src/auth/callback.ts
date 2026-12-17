import { sb } from "../api";

// Handle PKCE explicitly so an expired or cross-device link has a visible outcome.
// Keep unrelated query parameters and future hash routes intact.
export async function finishRedirect() {
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const keys = [
    "code",
    "error",
    "error_description",
    "error_code",
    "access_token",
    "refresh_token",
    "token_hash",
    "provider_token",
    "provider_refresh_token",
  ];
  const hasFragment = keys.some((k) => fragment.has(k));
  const code = url.searchParams.get("code");
  if (!hasFragment && !keys.some((k) => url.searchParams.has(k))) return;
  for (const key of keys) url.searchParams.delete(key);
  if (hasFragment) url.hash = "";
  history.replaceState(history.state, "", url);
  if (!code) throw new Error("invalid link");
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) throw error;
}
