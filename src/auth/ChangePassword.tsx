import { useState } from "react";
import { Captcha, errorKey, isPassword, must, sb } from "../api";
import { usePasswordDisplay } from "./Password";
import type { ActionScreen, Screen } from "../core/types";

/** For a signed-in member who knows the password. Recovery is a separate path. */
export function ChangePassword({ t, email }: Screen & { email: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <section className="recoveryCodes">
      {open ? (
        <Form
          t={t}
          email={email}
          done={() => {
            setOpen(false);
            setDone(true);
          }}
        />
      ) : (
        <button
          onClick={() => {
            setOpen(true);
            setDone(false);
          }}
        >
          {t("changePassword")}
        </button>
      )}
      {done && <p role="status">{t("passwordChanged")}</p>}
    </section>
  );
}

function Form({ t, email, done }: ActionScreen & { email: string }) {
  const [f, setF] = useState({ now: "", next: "", again: "" });
  const [token, setToken] = useState("");
  const [widget, redraw] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const secret = usePasswordDisplay({ t });
  const field = (key: keyof typeof f, label: string, fill: string) => (
    <input
      type={secret.type}
      aria-label={t(label)}
      placeholder={t(label)}
      autoComplete={fill}
      value={f[key]}
      onChange={(e) => setF({ ...f, [key]: e.target.value })}
    />
  );
  const submit = async () => {
    if (f.next !== f.again) return setMsg(t("mismatch"));
    if (f.next === f.now) return setMsg(t("same_password"));
    setBusy(true);
    setMsg("");
    try {
      await isPassword(email, f.now, token);
      await must(sb.auth.updateUser({ password: f.next }));
      // The password is already new, so a failure here has its own message.
      const { error } = await sb.auth.signOut({ scope: "others" });
      if (!error) return done();
      setF({ now: "", next: "", again: "" });
      setMsg(t("othersStay"));
    } catch (e) {
      const key = await errorKey(e);
      setMsg(t(key === "invalid_credentials" ? "wrongPassword" : key));
    }
    // A robot check is valid once.
    setToken("");
    redraw(widget + 1);
    setBusy(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h3>{t("changePassword")}</h3>
      {field("now", "currentPassword", "current-password")}
      {field("next", "newPassword", "new-password")}
      {field("again", "confirm", "new-password")}
      {secret.toggle}
      <Captcha key={widget} on={setToken} />
      <button
        className="primary"
        disabled={busy || !token || !f.now || f.next.length < 10}
      >
        {t("assistFinish")}
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
