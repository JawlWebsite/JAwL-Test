import { RecoveryCodes } from "./RecoveryCodes";
import { Tabs, defaultNavigation } from "../configuration/Navigation";
import type { ModuleId, Language, Navigation, Settings } from "../core/types";
import { lazy, Suspense } from "react";
const Governance = lazy(() => import("../governance/Governance"));
import { Safety } from "./Safety";
import { Spiral } from "../spiral/Spiral";
import { Wallet } from "../wallet/Wallet";
import { Discoveries } from "../energy/Discovery";
import { Reports } from "../energy/Reports";
import { Estimates } from "../energy/Designer";
import { ReportSummary } from "./ReportSummary";
import { useEffect, useState } from "react";
import { Welcome } from "./Welcome";
import { Finish } from "../auth/Forms";
import { Founder, Mfa } from "../founder/Founder";
import { sb, C, here, must } from "../api";
import type { AccountScreen, Membership } from "../core/types";
export function Home({ t, user }: AccountScreen) {
  const [selected, selectTab] = useState<ModuleId | "founder">();
  const [settings, setSettings] = useState<Settings>({});
  const [m, setM] = useState<Membership | null | undefined>(undefined),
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
  useEffect(() => {
    const go = () => selectTab("governance");
    window.addEventListener("founder-governance", go);
    return () => window.removeEventListener("founder-governance", go);
  }, []);
  const language = t("languageCode") as Language;
  const nav: Navigation = settings.public?.navigation ?? defaultNavigation;
  const tab =
    selected === "founder" && m?.role === "founder"
      ? "founder"
      : nav.tabs.some((x) => x.visible && x.id === selected)
        ? selected!
        : m?.role === "founder" && aal === "aal2" && nav.home === "spiral"
          ? "founder"
          : nav.home;
  const visible = (id: ModuleId) =>
    nav.tabs.some((x) => x.id === id && x.visible);
  const out = <button className="signout" onClick={() => sb.auth.signOut()}>{t("out")}</button>;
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
      <h2 className="member-status" data-status={m?.status}>{m && t(m.status)}</h2>
      {m?.status === "active" && (
        <>
          <Tabs
            nav={nav}
            lang={language}
            current={tab}
            choose={(id) => {
              selectTab(id);
            }}
          />
          {m.role === "founder" && aal === "aal2" && (
            <button
              className="founder-tab"
              aria-current={tab === "founder" ? "page" : undefined}
              onClick={() => selectTab("founder")}
            >
              {t("founderWorkspace")}
            </button>
          )}
          {m.role === "founder" && aal === "aal2" && tab === "founder" && (
            <Founder t={t} />
          )}
          {tab === "spiral" && <Spiral t={t} nav={nav} />}
          {visible("report") && (
            <div className="report-workspace" hidden={tab !== "report"}>
              <div className="side">
                <header className="report-intro">
                  <svg className="report-mark" aria-hidden="true" viewBox="0 0 64 64" fill="none"><path d="M51 11C28 11 14 22 14 40c0 8 5 13 13 13 18 0 27-19 24-42Z" fill="currentColor" opacity=".2"/><path d="M51 11C28 11 14 22 14 40c0 8 5 13 13 13 18 0 27-19 24-42ZM18 48c8-12 16-19 27-26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  <h2>{t("reportActivity")}</h2>
                  <p>{t("reportIntro")}</p>
                </header>
                {tab === "report" && <ReportSummary t={t} />}
              </div>
              <div className="report-columns stage">
                <div className="report-primary">
                  <Estimates t={t} primary />
                </div>
                <div className="report-secondary">
                  <Discoveries t={t} />
                  <Reports t={t} />
                </div>
              </div>
            </div>
          )}
          {visible("wallet") && (
            <div className="tab-panel" hidden={tab !== "wallet"}>
              <Wallet sender={user.id} t={t} />
            </div>
          )}
          {visible("governance") && (
            <div className="tab-panel" hidden={tab !== "governance"}>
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
        <p className="card announcement">{settings.members.announcement[language]}</p>
      )}
      {m?.status === "pending" && (
        <button onClick={() => load().catch(fail)}>{t("refresh")}</button>
      )}
      {m?.role === "founder" && aal !== "aal2" && <Mfa t={t} done={load} />}
      {m &&
        (m.status !== "active" || tab === "account") &&
        (m.role !== "founder" || aal === "aal2") && (
          <>
            {m.status === "active" && tab === "account" && (
              <section className="personal-photos" aria-label={t("personalPhotos")}>
                <h3>{t("personalPhotos")}</h3>
                <div className="stage">
                  <Reports t={t} />
                  <Discoveries t={t} historyOnly />
                </div>
              </section>
            )}
            <RecoveryCodes key={user.id} t={t} />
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
      <p role="status">{msg}</p>
      {out}
    </>
  );
}
