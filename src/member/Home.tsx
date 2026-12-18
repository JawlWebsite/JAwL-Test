import { Tabs, defaultNavigation } from "../configuration/Navigation";
import type { ModuleId, Language, Navigation, Settings } from "../core/types";
import { lazy, Suspense } from "react";
const Governance = lazy(() => import("../governance/Governance"));
import { Safety } from "./Safety";
import { Spiral } from "../spiral/Spiral";
import { Wallet } from "../wallet/Wallet";
import { Reports } from "../energy/Reports";
import { Estimates } from "../energy/Designer";
import { useEffect, useState } from "react";
import { Welcome } from "./Welcome";
import { Finish } from "../auth/Forms";
import { Founder, Mfa } from "../founder/Founder";
import { sb, C, here, must } from "../api";
import type { AccountScreen, Membership } from "../core/types";
export function Home({ t, user }: AccountScreen) {
  const [selected, selectTab] = useState<ModuleId>();
  const [settings, setSettings] = useState<Settings>({});
  const [m, setM] = useState<Membership | null | undefined>(undefined),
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
  const language = t("languageCode") as Language;
  const nav: Navigation = settings.public?.navigation ?? defaultNavigation;
  const tab = nav.tabs.some((x) => x.visible && x.id === selected)
    ? selected!
    : nav.home;
  const visible = (id: ModuleId) =>
    nav.tabs.some((x) => x.id === id && x.visible);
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
        heading={settings.public?.welcome?.[language]}
      />
    );
  return (
    <>
      <h2>{m && t(m.status)}</h2>
      {m?.status === "active" && (
        <>
          <Tabs
            nav={nav}
            lang={language}
            current={tab}
            choose={(id) => {
              setCodes([]);
              selectTab(id);
            }}
          />
          {tab === "spiral" && <Spiral t={t} nav={nav} />}
          {visible("report") && (
            <div hidden={tab !== "report"}>
              <Estimates t={t} />
              <Reports t={t} />
            </div>
          )}
          {visible("wallet") && (
            <div hidden={tab !== "wallet"}>
              <Wallet sender={user.id} t={t} />
            </div>
          )}
          {visible("governance") && (
            <div hidden={tab !== "governance"}>
              <Suspense fallback={null}>
                <Governance
                  t={t}
                  admin={m.role === "founder" && aal === "aal2"}
                />
              </Suspense>
            </div>
          )}
        </>
      )}
      {m && (
        <Safety
          t={t}
          active={m.status === "active"}
          admin={m.role === "founder" && aal === "aal2"}
        />
      )}
      {m?.status === "active" && settings.members?.announcement && (
        <p className="card">{settings.members.announcement[language]}</p>
      )}
      {m?.status === "pending" && (
        <button onClick={() => load().catch(fail)}>{t("refresh")}</button>
      )}
      {m?.role === "founder" &&
        (aal === "aal2" ? <Founder t={t} /> : <Mfa t={t} done={load} />)}
      {m &&
        (m.status !== "active" || tab === "account") &&
        (m.role !== "founder" || aal === "aal2") && (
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
