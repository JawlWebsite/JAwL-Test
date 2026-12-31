import { RecoveryCodes } from "./RecoveryCodes";
import { CodesReminder } from "./CodesReminder";
import { LogoMenu } from "./LogoMenu";
import { createPortal } from "react-dom";
import {
  Tabs,
  defaultNavigation,
  withCommunity,
} from "../configuration/Navigation";
import type { ModuleId, Language, Settings } from "../core/types";
import { lazy, Suspense } from "react";
const Governance = lazy(() => import("../governance/Governance"));
const Community = lazy(() => import("../community/Community"));
import type { Place as Spot } from "../community/Community";
import type { ProposalSeed, Visit } from "../community/shared";
import { Safety } from "./Safety";
import { Spiral } from "../spiral/Spiral";
import { Wallet } from "../wallet/Wallet";
import { Discoveries } from "../energy/Discovery";
import { Reports } from "../energy/Reports";
import { QuickReport } from "../energy/QuickReport";
import { ReportSummary } from "./ReportSummary";
import { Overview } from "./Overview";
import type { Place } from "./notices";
import { openRecord } from "../core/records";
import { useEffect, useState } from "react";
import { Welcome } from "./Welcome";
import { ChangePassword } from "../auth/ChangePassword";
import { Finish } from "../auth/Forms";
import { Founder, Mfa } from "../founder/Founder";
import { sb, C, here, must } from "../api";
import type { AccountScreen, Membership } from "../core/types";
export function Home({
  t,
  user,
  corner,
}: AccountScreen & { corner: HTMLElement | null }) {
  const [selected, selectTab] = useState<ModuleId | "founder">();
  const [photo, openPhoto] = useState<{ key: string }>();
  const [community, show] = useState<Spot>();
  const [seed, propose] = useState<ProposalSeed>();
  const [menu, showMenu] = useState(false);
  const [noticesPlace, placeNotices] = useState<HTMLElement | null>(null);
  const [counts, count] = useState<{ unread: number; requests: number }>();
  const [settings, setSettings] = useState<Settings>({});
  const [m, setM] = useState<Membership | null | undefined>(undefined),
    [msg, setMsg] = useState(""),
    [aal, setAal] = useState("");
  const fail = () => setMsg(t("error"));
  const [name, setName] = useState<{
    username: string;
    display_name: string;
  }>();
  const load = async () => {
    const id = await must(sb.rpc("me"));
    if (!id) {
      if (!(await must(sb.rpc("live_login")))) await sb.auth.signOut();
      else setM(null);
      return;
    }
    setSettings((await must(sb.rpc("read_config", { c: C }))) ?? {});
    const member = (await must(
      sb
        .from("memberships")
        .select("status,role,welcomed_at,profiles(username,display_name)")
        .eq("community_id", C)
        .eq("profile_id", id)
        .single(),
    )) as Membership & { profiles?: typeof name };
    // Set together, so a Founder never sees the page before the code. An unknown
    // level counts as the password alone, which matters only to the Founder.
    const level = await sb.auth.mfa
      .getAuthenticatorAssuranceLevel()
      .catch(() => undefined);
    setAal(level?.data?.currentLevel ?? "");
    setName(member?.profiles ?? undefined);
    setM(member);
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
  const nav = withCommunity(settings.public?.navigation ?? defaultNavigation);
  const tab =
    selected === "founder" && m?.role === "founder"
      ? "founder"
      : nav.tabs.some((x) => x.visible && x.id === selected)
        ? selected!
        : m?.role === "founder" &&
            aal === "aal2" &&
            // The current default and the one saved in earlier settings.
            ["report", "spiral"].includes(nav.home)
          ? "founder"
          : nav.home;
  const visible = (id: ModuleId) =>
    nav.tabs.some((x) => x.id === id && x.visible);
  const visit: Visit = (area, target) =>
    show((now) => ({ area, at: { ...now?.at, [area]: target } }));
  function follow({ tab: target, list, record, photo, part }: Place) {
    const allowed =
      !target ||
      (target === "founder"
        ? m?.role === "founder" && aal === "aal2"
        : visible(target));
    if (!allowed) return;
    return () => {
      showMenu(false);
      if (target) selectTab(target);
      openPhoto(photo ? { key: photo } : undefined);
      if (part) visit(part.area, { id: part.id });
      if (list) openRecord(list, record);
    };
  }
  const discuss: Visit = (area, target) => {
    selectTab("community");
    visit(area, target);
    openRecord(".forum", target.id && "topic-" + target.id);
  };
  // The menu stays in view on long pages, so a new screen starts at its top.
  const enter = (id: ModuleId | "founder") => {
    selectTab(id);
    window.scrollTo(0, 0);
  };
  const openCodes = follow({
    tab: "account",
    list: ".recoveryCodes",
    section: "recoveryCodes",
  });
  const out = (
    <button className="signout" onClick={() => sb.auth.signOut()}>
      {t("out")}
    </button>
  );
  if (m === null)
    return (
      <>
        <Finish user={user} t={t} done={load} />
        {out}
      </>
    );
  if (m?.role === "founder" && aal !== "aal2")
    return (
      <div className="founder-gate">
        <Mfa t={t} done={() => load().catch(fail)} />
        <p role="status">{msg}</p>
        {out}
      </div>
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
      <h2 className="member-status" data-status={m?.status}>
        {name && <bdi>{name.display_name}</bdi>}
        {m && <span>{t(m.status)}</span>}
      </h2>
      {m?.status === "active" && openCodes && (
        <CodesReminder key={user.id} t={t} open={openCodes} />
      )}
      {m?.status === "active" && (
        <>
          <div className="app-menu">
            <Tabs
              nav={nav}
              lang={language}
              current={tab}
              choose={(id) => {
                openPhoto(undefined);
                enter(id);
                if (id === "community")
                  show((now) => now ?? { area: "forum", at: { forum: {} } });
              }}
            />
            {m.role === "founder" && aal === "aal2" && (
              <button
                className="founder-tab"
                aria-current={tab === "founder" ? "page" : undefined}
                onClick={() => enter("founder")}
              >
                {t("founderWorkspace")}
              </button>
            )}
          </div>
          {m.role === "founder" && aal === "aal2" && tab === "founder" && (
            <Founder t={t} />
          )}
          {tab === "spiral" && <Spiral t={t} nav={nav} open={photo} />}
          {visible("report") && (
            <div className="report-workspace" hidden={tab !== "report"}>
              <div className="side">
                <header className="report-intro">
                  <svg
                    className="report-mark"
                    aria-hidden="true"
                    viewBox="0 0 64 64"
                    fill="none"
                  >
                    <path
                      d="M51 11C28 11 14 22 14 40c0 8 5 13 13 13 18 0 27-19 24-42Z"
                      fill="currentColor"
                      opacity=".2"
                    />
                    <path
                      d="M51 11C28 11 14 22 14 40c0 8 5 13 13 13 18 0 27-19 24-42ZM18 48c8-12 16-19 27-26"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <h2>{t("reportActivity")}</h2>
                </header>
                {tab === "report" && <ReportSummary t={t} />}
              </div>
              <div className="report-columns stage">
                <div className="report-primary">
                  <QuickReport t={t} />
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
                  seed={seed}
                  shown={tab === "governance"}
                  discuss={visible("community") ? discuss : undefined}
                />
              </Suspense>
            </div>
          )}
          {visible("community") && (community || tab === "community") && (
            <div className="tab-panel" hidden={tab !== "community"}>
              <Suspense fallback={null}>
                <Community
                  t={t}
                  admin={m.role === "founder" && aal === "aal2"}
                  place={community ?? { area: "forum", at: { forum: {} } }}
                  visit={visit}
                  propose={
                    visible("governance")
                      ? (draft) => {
                          propose({ ...draft, at: Date.now() });
                          selectTab("governance");
                          openRecord(".governance", "new-proposal");
                        }
                      : undefined
                  }
                  proposal={
                    visible("governance")
                      ? (id) => {
                          selectTab("governance");
                          openRecord(".governance", "proposal-" + id);
                        }
                      : undefined
                  }
                />
              </Suspense>
            </div>
          )}
        </>
      )}
      {m?.status === "active" &&
        tab === "account" &&
        (m.role !== "founder" || aal === "aal2") && (
          <Overview t={t} name={name} can={visible} go={selectTab}>
            <Reports t={t} />
            <Discoveries t={t} historyOnly />
          </Overview>
        )}
      {m &&
        corner &&
        createPortal(
          <LogoMenu
            t={t}
            unread={counts?.unread}
            shown={menu}
            show={showMenu}
            notices={placeNotices}
          >
            {out}
          </LogoMenu>,
          corner,
        )}
      {/* It keeps counting notices while another tab is shown. */}
      {m && (
        <div
          className="inbox"
          hidden={m.status === "active" && tab !== "account"}
        >
          <Safety
            t={t}
            active={m.status === "active"}
            admin={m.role === "founder" && aal === "aal2"}
            follow={follow}
            place={noticesPlace}
            reading={menu}
            counted={(unread, requests) => count({ unread, requests })}
          />
        </div>
      )}
      {m?.status === "active" && settings.members?.announcement && (
        <p className="card announcement">
          {settings.members.announcement[language]}
        </p>
      )}
      {m?.status === "pending" && (
        <button onClick={() => load().catch(fail)}>{t("refresh")}</button>
      )}
      {m &&
        (m.status !== "active" || tab === "account") &&
        (m.role !== "founder" || aal === "aal2") && (
          <details
            className="account-settings"
            open={m.status !== "active" || undefined}
          >
            <summary>{t("accountSettings")}</summary>
            {user.email && user.app_metadata?.provider === "email" && (
              <ChangePassword t={t} email={user.email} />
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
          </details>
        )}
      <p role="status">{msg}</p>
      {(m?.status !== "active" || tab === "account") && out}
    </>
  );
}
