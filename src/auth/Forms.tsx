import { Instructions } from "../configuration/Brand";
import { usePasswordDisplay } from "./Password";
import { Assisted, savedRequest } from "./Assisted";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { sb, C, email, must, here, errorKey, Captcha } from "../api";
import type {
  Screen,
  ActionScreen,
  AccountScreen,
  RegistrationSettings,
  Language,
} from "../core/types";
type Fields = Partial<Record<string, string | boolean>> & {
  username?: string;
  password?: string;
  reason?: string;
  rules?: boolean;
};
// The same width as the two columns in style.css, section 11.
const columns = matchMedia("(min-width: 60.01rem)");
const useColumns = () =>
  useSyncExternalStore(
    (changed) => {
      columns.addEventListener("change", changed);
      return () => columns.removeEventListener("change", changed);
    },
    () => columns.matches,
  );
/** What the register function refuses, by field, so it is said before sending. */
function problemsOf(f: Fields, invited: boolean, byMail: boolean) {
  const password = f.password ?? "",
    display = String(f.display ?? "").trim();
  const found: Record<string, string | false> = {
    password: (password.length < 10 || password.length > 256) && "needPassword",
    confirm: password !== (f.confirm ?? "") && "mismatch",
  };
  if (!byMail)
    Object.assign(found, {
      username:
        !/^[a-z0-9_]{3,30}$/i.test((f.username ?? "").trim()) && "needUsername",
      display: (!display || display.length > 60) && "needDisplay",
      invite: invited && !String(f.invite ?? "").trim() && "needInvite",
      rules: !f.rules && "needRules",
    });
  return found;
}

function Consent({
  t,
  f,
  setF,
  cfg,
  problem,
}: Screen & {
  problem?: boolean;
  f: Fields;
  setF: (next: Fields) => void;
  cfg: RegistrationSettings;
}) {
  const lang = t("languageCode") as Language;
  return (
    <>
      <textarea
        maxLength={500}
        aria-label={t("reason")}
        placeholder={t("reason")}
        value={f.reason ?? ""}
        onChange={(e) => setF({ ...f, reason: e.target.value })}
      />
      <details>
        <summary>
          {t("terms")} · v{cfg.version ?? 0}
        </summary>
        <p>{cfg.public?.rules?.[lang] || t("defaultRules")}</p>
        <p>{cfg.public?.privacy?.[lang] || t("defaultPrivacy")}</p>
      </details>
      <label>
        <input
          type="checkbox"
          checked={!!f.rules}
          aria-invalid={problem || undefined}
          aria-describedby={problem ? "problem-rules" : undefined}
          onChange={(e) => setF({ ...f, rules: e.target.checked })}
        />{" "}
        {t("rules")}
      </label>
    </>
  );
}

export function Auth({ t }: Screen) {
  const [view, setView] = useState(() => (savedRequest() ? "assist" : "login")),
    [f, setF] = useState<Fields>({}),
    [token, setToken] = useState(""),
    [n, setN] = useState(0),
    [msg, setMsg] = useState(""),
    [cfg, setCfg] = useState<RegistrationSettings | null>(null);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((d) => setCfg(d ?? {}))
      .catch(() => setMsg(t("error")));
  }, []);
  // In one column the form opens on request, so the Spiral is seen first. A saved
  // recovery request opens at once.
  const wide = useColumns();
  const [asked, ask] = useState(view === "assist");
  const shown = wide || asked;
  const secret = usePasswordDisplay({ t });
  const mode = cfg?.registration_mode ?? "approval",
    methods = { username: true, email: false, google: false, ...cfg?.methods };
  const open = cfg && mode !== "closed" && (methods.username || methods.email);
  const id = f.username ?? "",
    isMail = id.includes("@");
  const byMail =
    view === "register" && methods.email && (isMail || !methods.username);
  // Shown after the first press of the button, then corrected while typing.
  const [tries, tried] = useState(0);
  const form = useRef<HTMLElement>(null);
  const problems: ReturnType<typeof problemsOf> =
    tries && view === "register"
      ? problemsOf(f, mode.startsWith("invite"), byMail)
      : {};
  useEffect(() => {
    if (tries)
      form.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
  }, [tries]);
  const flag = (k: string) =>
    problems[k]
      ? { "aria-invalid": true, "aria-describedby": "problem-" + k }
      : {};
  const problem = (k: string) =>
    problems[k] && (
      <small id={"problem-" + k} className="problem">
        {t(problems[k])}
      </small>
    );
  const field = (k: string, type = "text") => (
    <>
      <input
        aria-label={t(k)}
        placeholder={t(k)}
        type={type}
        value={String(f[k] ?? "")}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
        {...flag(k)}
      />
      {problem(k)}
    </>
  );
  const submit = async (kind = view) => {
    if (
      kind === "register" &&
      Object.values(problemsOf(f, mode.startsWith("invite"), byMail)).some(
        Boolean,
      )
    ) {
      // Nothing was sent, so the human check stays valid.
      setMsg(t("checkFields"));
      return tried(tries + 1);
    }
    try {
      if (isMail && id.trim().toLowerCase().endsWith("@users.jawl.invalid")) {
        setMsg(t("invalid_input"));
        return;
      }
      if (
        kind === "recover" &&
        f.password !== f.confirm
      ) {
        setMsg(t("mismatch"));
        return;
      }
      if (kind === "login")
        await must(
          sb.auth.signInWithPassword({
            email: isMail ? id.trim() : email(id),
            password: f.password ?? "",
            options: { captchaToken: token },
          }),
        );
      else if (kind === "forgot") {
        await must(
          sb.auth.resetPasswordForEmail(id.trim(), {
            captchaToken: token,
            redirectTo: here(),
          }),
        );
        setMsg(t("checkMail"));
      } else if (
        kind === "register" &&
        methods.email &&
        (isMail || !methods.username)
      ) {
        await must(
          sb.auth.signUp({
            email: id.trim(),
            password: f.password ?? "",
            options: { captchaToken: token, emailRedirectTo: here() },
          }),
        );
        setMsg(t("checkMail"));
      } else {
        const result = await must(
          sb.functions.invoke(kind, {
            body: {
              // A phone keyboard adds a space after a suggested word.
              username: id.trim(),
              password: f.password ?? "",
              displayName: f.display,
              invite: f.invite,
              code: f.code,
              acceptedRules: f.rules,
              acceptedVersion: cfg?.version ?? 0,
              reason: f.reason,
              captcha: token,
            },
          }),
        );
        setView("login");
        secret.hide();
        tried(0);
        setF({ username: id.trim() });
        setMsg(t(result?.result === "pending" ? "pending" : "done"));
      }
    } catch (e) {
      const key = await errorKey(e);
      setMsg(
        t(
          key === "registration_failed" && !mode.startsWith("invite")
            ? "usernameTaken"
            : key,
        ),
      );
    }
    setToken("");
    setN(n + 1);
  };
  const identifierLabel =
    [
      (view !== "register" || methods.username) && t("username"),
      (view !== "register" || methods.email) && t("email"),
    ]
      .filter(Boolean)
      .join(" / ") || t("username");
  return (
    <section ref={form} className={shown ? "auth" : "auth auth-closed"}>
      <nav className="segments">
        {[
          "login",
          ...(open ? ["register"] : []),
          ...(shown ? ["recover"] : []),
        ].map((v) => (
          <button
            key={v}
            disabled={wide && v === view}
            aria-expanded={wide ? undefined : shown && v === view}
            onClick={() => {
              // Pressing the open form's button closes it, with its CAPTCHA.
              const close = shown && v === view;
              ask(!close);
              if (close) setToken("");
              setView(v);
              secret.hide();
              tried(0);
              setF({});
              setMsg("");
            }}
          >
            {t(v)}
          </button>
        ))}
      </nav>
      {shown && mode === "closed" && <p>{t("closedNow")}</p>}
      {shown && <h2>{t(view)}</h2>}
      {!shown ? null : view === "assist" ? (
        <Assisted
          t={t}
          done={(username) => {
            setView("login");
            setF({ username });
            setMsg(t("done"));
          }}
        />
      ) : (
        <>
          <Instructions
            content={cfg?.public}
            lang={t("languageCode") as Language}
            view={view}
          />
          <input
            aria-label={identifierLabel}
            placeholder={identifierLabel}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={id}
            onChange={(e) => setF({ ...f, username: e.target.value })}
            {...flag("username")}
          />
          {problem("username")}
          {field("password", secret.type)}
          {["register", "recover"].includes(view) &&
            field("confirm", secret.type)}
          {secret.toggle}
          {view === "register" && !byMail && (
            <>
              {field("display")}
              {mode.startsWith("invite") && field("invite")}
              <Consent
                t={t}
                f={f}
                setF={setF}
                cfg={cfg ?? {}}
                problem={!!problems.rules}
              />
              {problem("rules")}
        </>
      )}
      {view === "recover" && field("code")}
      <Captcha key={n} on={setToken} />
      <button className="primary" disabled={!token} onClick={() => submit()}>
        {t("send")}
      </button>
      {view === "recover" && methods.email && (
        <button disabled={!token || !isMail} onClick={() => submit("forgot")}>
          {t("forgot")}
        </button>
      )}
      {view === "recover" && (
        <button
          onClick={() => {
            setView("assist");
            secret.hide();
            setF({});
            setMsg("");
          }}
        >
          {t("assist")}
        </button>
      )}
      {methods.google && (
        <button
          onClick={() =>
            sb.auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: here() },
            })
          }
        >
          {t("google")}
        </button>
      )}
      <p role="status">{msg}</p>
        </>
      )}
    </section>
  );
}

export function Finish({ t, done, user }: ActionScreen & AccountScreen) {
  const [cfg, setCfg] = useState<RegistrationSettings | null>(null);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((d) => setCfg(d ?? {}))
      .catch(() => setMsg(t("error")));
  }, []);
  const [f, setF] = useState<Fields>({}),
    [msg, setMsg] = useState("");
  const secret = usePasswordDisplay({ t });
  const field = (k: string, type = "text") => (
    <input
      type={type}
      aria-label={t(k)}
      placeholder={t(k)}
      onChange={(e) => setF({ ...f, [k]: e.target.value })}
    />
  );
  if (!cfg) return <p role="status">{msg}</p>;
  const internal = user.email?.endsWith("@users.jawl.invalid");
  // Set by ops/accounts.mjs. Whoever opened the account knows this password.
  const first = user.user_metadata?.first_password === true;
  const next = String(f.password ?? "");
  const finish = async () => {
    try {
      if (first) {
        if (next !== f.confirm) return setMsg(t("mismatch"));
        await must(
          sb.auth.updateUser({
            password: next,
            data: { first_password: null },
          }),
        );
      }
      await must(
        sb.rpc("complete_registration", {
          c: C,
          uname: internal ? user.email!.split("@")[0] : f.username,
          dname: f.display,
          invite: f.invite ?? null,
          accepted: f.rules,
          accepted_version: cfg.version ?? 0,
          reason: f.reason ?? null,
        }),
      );
      done();
    } catch (e) {
      const key = await errorKey(e);
      setMsg(
        t(
          ["same_password", "weak_password"].includes(key)
            ? key
            : "registration_failed",
        ),
      );
    }
  };
  return (
    <section className="auth">
      {first && (
        <>
          <p>{t("firstPassword")}</p>
          <div>{field("password", secret.type)}</div>
          <div>{field("confirm", secret.type)}</div>
          {secret.toggle}
        </>
      )}
      {(internal
        ? ["display", "invite"]
        : ["username", "display", "invite"]
      ).map((k) => (
        <div key={k}>{field(k)}</div>
      ))}
      <Consent t={t} f={f} setF={setF} cfg={cfg ?? {}} />
      <button
        className="primary"
        disabled={!f.rules || (first && next.length < 10)}
        onClick={finish}
      >
        {t("finish")}
      </button>
      <p>{msg}</p>
    </section>
  );
}

export function Reset({ t, done }: ActionScreen) {
  const [p, setP] = useState(""),
    [msg, setMsg] = useState("");
  const [changed, setChanged] = useState(false);
  const secret = usePasswordDisplay({ t });
  const submit = async () => {
    try {
      if (!changed) {
        await must(sb.auth.updateUser({ password: p }));
        setP("");
        setChanged(true);
      }
      const { error } = await sb.auth.signOut({ scope: "global" });
      if (error) throw error;
      done();
    } catch {
      setMsg(t("error"));
    }
  };
  return (
    <section className="auth">
      {!changed && (
        <>
          <input
            type={secret.type}
            aria-label={t("password")}
            placeholder={t("password")}
            onChange={(e) => setP(e.target.value)}
          />
          {secret.toggle}
        </>
      )}
      <button className="primary" disabled={!changed && p.length < 10} onClick={submit}>
        {t(changed ? "retryLogout" : "send")}
      </button>
      <p>{msg}</p>
    </section>
  );
}
