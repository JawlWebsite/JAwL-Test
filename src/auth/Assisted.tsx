import { useState } from "react";
import { C, Captcha, errorKey, must, sb } from "../api";
import type { Screen } from "../core/types";
import { usePasswordDisplay } from "./Password";

type Request = { key: string; code: string; username: string; until: number };
const place = "jawl:" + C + ":recovery";

// The key stays in this browser, so the request survives a closed tab until it expires.
export function savedRequest(): Request | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(place) ?? "null");
    if (saved?.key && saved.code && saved.until > Date.now()) return saved;
    localStorage.removeItem(place);
  } catch {
    // Without storage the request lives as long as this page.
  }
}
function keep(request?: Request) {
  try {
    if (request) localStorage.setItem(place, JSON.stringify(request));
    else localStorage.removeItem(place);
  } catch {
    // See savedRequest.
  }
}

/** Recovery without a code: the Founder identifies the member, who then sets a password here. */
export function Assisted({
  t,
  done,
}: Screen & { done: (username: string) => void }) {
  const [request, set] = useState(savedRequest);
  const [username, name] = useState("");
  const [password, type] = useState("");
  const [again, repeat] = useState("");
  const [token, setToken] = useState("");
  const [turn, next] = useState(0);
  const [busy, work] = useState(false);
  const [message, say] = useState("");
  const secret = usePasswordDisplay({ t });
  const change = (value?: Request) => {
    keep(value);
    set(value);
    type("");
    repeat("");
    secret.hide();
  };
  const submit = async () => {
    if (busy) return;
    // Checked before sending, because sending spends the approval.
    if (request && password !== again) return say("mismatch");
    work(true);
    say("");
    try {
      if (request) {
        await must(
          sb.functions.invoke("recover", {
            body: { step: "finish", key: request.key, password, captcha: token },
          }),
        );
        change();
        done(request.username);
        return;
      }
      const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const id = username.trim().toLowerCase();
      const { result } = await must(
        sb.functions.invoke("recover", {
          body: { step: "request", username: id, key, captcha: token },
        }),
      );
      change({ key, code: result, username: id, until: Date.now() + 864e5 });
    } catch (e) {
      const reason = await errorKey(e);
      // The approval was spent, so this request cannot be used again.
      if (["recovery_restart", "recovery_uncertain"].includes(reason)) change();
      say(reason);
    } finally {
      work(false);
      setToken("");
      next((n) => n + 1);
    }
  };
  return (
    <div className="assisted">
      {request ? (
        <>
          <p>{t("assistCode")}</p>
          <p>
            <strong className="request-code" dir="ltr" translate="no">
              {request.code.slice(0, 4)}-{request.code.slice(4)}
            </strong>
          </p>
          <p>{t("assistNext")}</p>
          <input
            type={secret.type}
            aria-label={t("password")}
            placeholder={t("password")}
            autoComplete="new-password"
            value={password}
            onChange={(e) => type(e.target.value)}
          />
          <input
            type={secret.type}
            aria-label={t("confirm")}
            placeholder={t("confirm")}
            autoComplete="new-password"
            value={again}
            onChange={(e) => repeat(e.target.value)}
          />
          {secret.toggle}
        </>
      ) : (
        <>
          <p>{t("assistIntro")}</p>
          <input
            aria-label={t("username")}
            placeholder={t("username")}
            value={username}
            onChange={(e) => name(e.target.value)}
          />
        </>
      )}
      <Captcha key={turn} on={setToken} />
      <button
        className="primary"
        disabled={
          !token || busy || (request ? password.length < 10 : !username.trim())
        }
        onClick={submit}
      >
        {t(request ? "assistFinish" : "assistSend")}
      </button>
      {request && (
        <button
          disabled={busy}
          onClick={() => {
            change();
            say("");
          }}
        >
          {t("assistAgain")}
        </button>
      )}
      <p role="status">{message && t(message)}</p>
    </div>
  );
}
