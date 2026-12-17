import "./style.css";
import { Welcome } from "./Welcome";
import { finishRedirect } from "./authCallback";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { sb, C, email, must, here, errorKey, Captcha } from "./api";
import { tr } from "./i18n";
import { Founder, Mfa } from "./Founder";

function Consent({ t, f, setF, cfg }) {
  const lang = t("languageCode");
  return (
    <>
      <textarea
        maxLength={500}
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
          style={{ width: "auto" }}
          checked={!!f.rules}
          onChange={(e) => setF({ ...f, rules: e.target.checked })}
        />{" "}
        {t("rules")}
      </label>
    </>
  );
}

function Auth({ t }) {
  const [view, setView] = useState("login"),
    [f, setF] = useState<any>({}),
    [token, setToken] = useState(""),
    [n, setN] = useState(0),
    [msg, setMsg] = useState(""),
    [cfg, setCfg] = useState<any>(null);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((d) => setCfg(d ?? {}))
      .catch(() => setMsg(t("error")));
  }, []);
  const mode = cfg?.registration_mode ?? "approval",
    methods = { username: true, email: false, google: false, ...cfg?.methods };
  const open = cfg && mode !== "closed" && (methods.username || methods.email);
  const field = (k: string, type = "text") => (
    <input
      placeholder={t(k)}
      type={type}
      value={f[k] ?? ""}
      onChange={(e) => setF({ ...f, [k]: e.target.value })}
    />
  );
  const id = f.username ?? "",
    isMail = id.includes("@");
  const submit = async (kind = view) => {
    try {
      if (isMail && id.trim().toLowerCase().endsWith("@users.jawl.invalid")) {
        setMsg(t("invalid_input"));
        return;
      }
      if (kind === "register" && f.password !== f.confirm) {
        setMsg(t("mismatch"));
        return;
      }
      if (kind === "login")
        await must(
          sb.auth.signInWithPassword({
            email: isMail ? id.trim() : email(id),
            password: f.password,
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
            password: f.password,
            options: { captchaToken: token, emailRedirectTo: here() },
          }),
        );
        setMsg(t("checkMail"));
      } else {
        const result = await must(
          sb.functions.invoke(kind, {
            body: {
              username: id,
              password: f.password,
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
        setF({ username: id });
        setMsg(t(result?.result === "pending" ? "pending" : "done"));
      }
    } catch (e) {
      setMsg(t(await errorKey(e)));
    }
    setToken("");
    setN(n + 1);
  };
  const byMail =
    view === "register" && methods.email && (isMail || !methods.username);
  return (
    <>
      <nav>
        {["login", ...(open ? ["register"] : []), "recover"].map((v) => (
          <button
            key={v}
            disabled={v === view}
            onClick={() => {
              setView(v);
              setF({});
              setMsg("");
            }}
          >
            {t(v)}
          </button>
        ))}
      </nav>
      {mode === "closed" && <p>{t("closedNow")}</p>}
      <h2>{t(view)}</h2>
      <input
        placeholder={
          [
            (view !== "register" || methods.username) && t("username"),
            (view !== "register" || methods.email) && t("email"),
          ]
            .filter(Boolean)
            .join(" / ") || t("username")
        }
        value={id}
        onChange={(e) => setF({ ...f, username: e.target.value })}
      />
      {field("password", "password")}
      {view === "register" && field("confirm", "password")}
      {view === "register" && !byMail && (
        <>
          {field("display")}
          {mode.startsWith("invite") && field("invite")}
          <Consent t={t} f={f} setF={setF} cfg={cfg} />
        </>
      )}
      {view === "recover" && field("code")}
      <Captcha key={n} on={setToken} />
      <button disabled={!token} onClick={() => submit()}>
        {t("send")}
      </button>
      {view === "recover" && methods.email && (
        <button disabled={!token || !isMail} onClick={() => submit("forgot")}>
          {t("forgot")}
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
  );
}

function Finish({ t, done, user }) {
  const [cfg, setCfg] = useState<any>(null);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((d) => setCfg(d ?? {}))
      .catch(() => setMsg(t("error")));
  }, []);
  const [f, setF] = useState<any>({}),
    [msg, setMsg] = useState("");
  const field = (k: string) => (
    <input
      placeholder={t(k)}
      onChange={(e) => setF({ ...f, [k]: e.target.value })}
    />
  );
  if (!cfg) return <p role="status">{msg}</p>;
  const internal = user.email?.endsWith("@users.jawl.invalid");
  return (
    <>
      {(internal
        ? ["display", "invite"]
        : ["username", "display", "invite"]
      ).map((k) => (
        <div key={k}>{field(k)}</div>
      ))}
      <Consent t={t} f={f} setF={setF} cfg={cfg} />
      <button
        disabled={!f.rules}
        onClick={() =>
          must(
            sb.rpc("complete_registration", {
              c: C,
              uname: internal ? user.email.split("@")[0] : f.username,
              dname: f.display,
              invite: f.invite ?? null,
              accepted: f.rules,
              accepted_version: cfg.version ?? 0,
              reason: f.reason ?? null,
            }),
          )
            .then(done)
            .catch(() => setMsg(t("registration_failed")))
        }
      >
        {t("finish")}
      </button>
      <p>{msg}</p>
    </>
  );
}

function Home({ t, user }) {
  const [settings, setSettings] = useState<any>({});
  const [m, setM] = useState<any>(undefined),
    [codes, setCodes] = useState<string[]>([]),
    [msg, setMsg] = useState(""),
    [aal, setAal] = useState("");
  const fail = () => setMsg(t("error"));
  const load = async () => {
    const id = await must(sb.rpc("me"));
    if (!id) {
      if (!(await must(sb.rpc("live_login")))) await sb.auth.signOut();
      else setM(null);
      return;
    }
    setSettings((await must(sb.rpc("read_config", { c: C }))) ?? {});
    setM(
      await must(
        sb
          .from("memberships")
          .select("status,role,welcomed_at")
          .eq("community_id", C)
          .eq("profile_id", id)
          .single(),
      ),
    );
    setAal(
      (await must(sb.auth.mfa.getAuthenticatorAssuranceLevel())).currentLevel ??
        "",
    );
  };
  useEffect(() => {
    load().catch(fail);
  }, []);
  const out = <button onClick={() => sb.auth.signOut()}>{t("out")}</button>;
  if (m === null)
    return (
      <>
        <Finish user={user} t={t} done={load} />
        {out}
      </>
    );
  if (m?.status === "active" && !m.welcomed_at)
    return (
      <Welcome
        t={t}
        done={load}
        heading={settings.public?.welcome?.[t("languageCode")]}
      />
    );
  return (
    <>
      <h2>{m && t(m.status)}</h2>
      {m?.status === "pending" && (
        <button onClick={() => load().catch(fail)}>{t("refresh")}</button>
      )}
      {m?.role === "founder" &&
        (aal === "aal2" ? <Founder t={t} /> : <Mfa t={t} done={load} />)}
      {m && (m.role !== "founder" || aal === "aal2") && (
        <>
          <button
            onClick={() =>
              must(sb.rpc("new_recovery_codes")).then(setCodes).catch(fail)
            }
          >
            {t("codes")}
          </button>
          <button
            onClick={() => {
              if (confirm(t("sure")))
                must(sb.rpc("revoke_recovery_codes"))
                  .then(() => {
                    setCodes([]);
                    setMsg(t("done"));
                  })
                  .catch(fail);
            }}
          >
            {t("revokeCodes")}
          </button>
          {settings.methods?.google && (
            <button
              onClick={() =>
                must(
                  sb.auth.linkIdentity({
                    provider: "google",
                    options: { redirectTo: here() },
                  }),
                ).catch(fail)
              }
            >
              {t("link")}
            </button>
          )}
        </>
      )}
      <pre dir="ltr">{codes.join("\n")}</pre>
      <p role="status">{msg}</p>
      {out}
    </>
  );
}

function Reset({ t, done }) {
  const [p, setP] = useState(""),
    [msg, setMsg] = useState("");
  const [changed, setChanged] = useState(false);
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
    <>
      {!changed && (
        <input
          type="password"
          placeholder={t("password")}
          onChange={(e) => setP(e.target.value)}
        />
      )}
      <button disabled={!changed && p.length < 10} onClick={submit}>
        {t(changed ? "retryLogout" : "send")}
      </button>
      <p>{msg}</p>
    </>
  );
}

function App() {
  const [lang, setLang] = useState<"he" | "en">("he"),
    [session, setSession] = useState<any>(null),
    [reset, setReset] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [badLink, setBadLink] = useState(false);
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((e, s) => {
      if (e === "PASSWORD_RECOVERY") setReset(true);
      setSession(s);
    });
    finishRedirect()
      .catch(() => setBadLink(true))
      .finally(() => {
        sb.auth.getSession().then((r) => {
          setSession(r.data.session);
          setInitialized(true);
        });
      });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  }, [lang]);
  const t = tr(lang);
  return (
    <main>
      <button
        className="locale"
        onClick={() => setLang(lang === "he" ? "en" : "he")}
      >
        {lang === "he" ? "English" : "עברית"}
      </button>
      <h1>JAwL</h1>
      {badLink && <p role="alert">{t("badLink")}</p>}
      {!initialized ? null : reset ? (
        <Reset t={t} done={() => setReset(false)} />
      ) : session ? (
        <Home key={session.user.id} t={t} user={session.user} />
      ) : (
        <Auth t={t} />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
