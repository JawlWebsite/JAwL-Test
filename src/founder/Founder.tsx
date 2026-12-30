import { QuickAction } from "../energy/QuickAction";
import { TransferPhotos } from "./TransferPhotos";
import { CurrencyPolicy } from "../energy/CurrencyPolicy";
import { UploadPolicy } from "../energy/UploadPolicy";
import { EnergyReview } from "../energy/EnergyReview";
import { Participation } from "../energy/Assessment";
import { Corrections } from "./Corrections";
import { Dashboard } from "./Dashboard";
import { Operations } from "./Operations";
import { Recovery } from "./Recovery";
import { Trust } from "./Trust";
import { readTrust, type Grant } from "../energy/trust";
import { Reports } from "../energy/Reports";
import { DiscoveryPolicy, DiscoveryQueue } from "../energy/Discovery";
import { Designer, Estimates } from "../energy/Designer";
import { Studio } from "../configuration/Studio";
import type { Screen, ActionScreen, Version } from "../core/types";
import { useEffect, useRef, useState } from "react";
import { sb, C, must } from "../api";

export function Mfa({
  t,
  done,
  additional = false,
}: ActionScreen & { additional?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [factors, setF] = useState<any[]>([]),
    [qr, setQr] = useState<any>(null),
    [code, setCode] = useState(""),
    [msg, setMsg] = useState("");
  useEffect(() => {
    sb.auth.mfa.listFactors().then((r) => {
      if (r.error) return setMsg(t("error"));
      setF(r.data.all);
      setLoaded(true);
    });
  }, []);
  const verified = factors.filter(
    (f) => f.status === "verified" && f.factor_type === "totp",
  );
  const enroll = async () => {
    try {
      for (const f of factors.filter(
        (f) => f.status !== "verified" && f.factor_type === "totp",
      ))
        await sb.auth.mfa.unenroll({ factorId: f.id });
      setQr(
        await must(
          sb.auth.mfa.enroll({
            factorType: "totp",
            friendlyName: "jawl-" + Date.now(),
          }),
        ),
      );
    } catch {
      setMsg(t("error"));
    }
  };
  const verify = async () => {
    const ids = qr ? [qr.id] : verified.map((f) => f.id);
    for (const factorId of ids)
      if (!(await sb.auth.mfa.challengeAndVerify({ factorId, code })).error)
        return done();
    setMsg(t("error"));
  };
  if (additional && (!loaded || verified.length >= 2))
    return msg ? <p>{msg}</p> : null;
  return (
    <section>
      <h3>{t(additional ? "secondFactor" : "mfa")}</h3>
      {loaded && (additional || !verified.length) && !qr && (
        <button onClick={enroll}>{t("enroll")}</button>
      )}
      {qr && (
        <>
          <img src={qr.totp.qr_code} alt="QR" />
          <p dir="ltr">{qr.totp.secret}</p>
        </>
      )}
      {(qr || (!additional && verified.length > 0)) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <label htmlFor={additional ? "backup-totp" : "founder-totp"}>
            {t("authenticatorCode")}
          </label>
          <input
            id={additional ? "backup-totp" : "founder-totp"}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            placeholder={t("code")}
            autoFocus={!additional}
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="primary">{t("send")}</button>
        </form>
      )}
      <p role="status">{msg}</p>
    </section>
  );
}

/* One section shows at a time. Daily work comes before the settings, and every
   section stays loaded, so unsaved edits remain when moving between them. */
const groups = [
  [
    "dailyWork",
    [
      ["founder-overview", "founderOverview"],
      ["founder-review", "founderReview"],
      ["founder-members", "members"],
    ],
  ],
  [
    "advancedSettings",
    [
      ["founder-content", "founderContent"],
      ["founder-energy", "founderEnergy"],
    ],
  ],
] as const;
const home = "founder-overview";
const ids: string[] = groups.flatMap(([, sections]) =>
  sections.map(([id]) => id),
);

export function Founder({ t }: Screen) {
  const [factorKey, setFactorKey] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [grants, setGrants] = useState<Grant[]>();
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const [unfinished, setUnfinished] = useState<{
    overHour: number;
    overMonth: number;
  }>();
  const [members, setM] = useState<any[]>([]),
    [invites, setI] = useState<any[]>([]),
    [versions, setV] = useState<Version[] | null>(null);
  const [uses, setUses] = useState(1),
    [expires, setExp] = useState(""),
    [need, setNeed] = useState(""),
    [out, setOut] = useState("");
  const load = async () => {
    setM(
      await must(
        sb
          .from("memberships")
          .select(
            "status,role,profile_id,applied_at,application_method,joining_reason,accepted_version,profiles(username,display_name)",
          )
          .eq("community_id", C),
      ),
    );
    setHistory(
      await must(
        sb
          .from("audit_log")
          .select("id,entity,old_value,new_value,created_at,reason")
          .eq("community_id", C)
          .eq("operation", "membership")
          .order("id", { ascending: false }),
      ),
    );
    setUnfinished(await must(sb.rpc("registration_backlog", { c: C })));
    setI(await must(sb.rpc("list_invites", { c: C })));
    setReady(
      (await must(
        sb
          .from("provider_readiness")
          .select("email,google")
          .eq("community_id", C)
          .maybeSingle(),
      )) ?? {},
    );
    setV(
      await must(
        sb
          .from("config_versions")
          .select("version,state,data,created_at")
          .eq("community_id", C)
          .order("version", { ascending: false }),
      ),
    );
    setGrants(await readTrust());
  };
  const act = async (p: PromiseLike<any>) => {
    try {
      await must(p);
      await load();
    } catch {
      setOut(t("error"));
    }
  };
  useEffect(() => {
    load().catch(() => setOut(t("error")));
  }, []);
  const workspace = useRef<HTMLElement>(null);
  // Studio reloads the page after saving. The address keeps the open section.
  const [current, choose] = useState(() => {
    const id = location.hash.slice(1);
    return ids.includes(id) ? id : home;
  });
  // A link to a record opens the section that holds it, and the browser's own
  // back button returns to the previous one.
  useEffect(() => {
    const element = workspace.current;
    const reveal = (event: Event) => {
      const section = (event.target as Element).closest(".founder-section");
      const id = section?.getAttribute("aria-labelledby");
      if (id) choose(id);
    };
    const back = () => {
      const id = location.hash.slice(1) || home;
      if (ids.includes(id)) choose(id);
    };
    element?.addEventListener("reveal", reveal);
    window.addEventListener("hashchange", back);
    return () => {
      element?.removeEventListener("reveal", reveal);
      window.removeEventListener("hashchange", back);
    };
  }, []);
  const enter = (id: string) => {
    choose(id);
    // After the section is shown, and not in the middle of a long one.
    setTimeout(() => workspace.current?.scrollIntoView({ block: "start" }), 0);
  };
  const toOverview = (
    <a className="to-overview" href={"#" + home} onClick={() => enter(home)}>
      {t("toOverview")}
    </a>
  );
  return (
    <section className="founder-workspace" ref={workspace}>
      <h2>{t("founderWorkspace")}</h2>
      <nav className="founder-jump" aria-label={t("founderWorkspace")}>
        {groups.map(([group, sections]) => (
          <div key={group} role="group" aria-label={t(group)}>
            <small aria-hidden="true">{t(group)}</small>
            {sections.map(([id, label]) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={current === id ? "true" : undefined}
                onClick={() => enter(id)}
              >
                {t(label)}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <section
        className="founder-section"
        aria-labelledby="founder-overview"
        hidden={current !== "founder-overview"}
      >
        <h3 id="founder-overview">{t("founderOverview")}</h3>
        <Operations
          t={t}
          pendingMembers={members.filter((m) => m.status === "pending")}
        />
        <Dashboard t={t} />
        <Mfa
          key={factorKey}
          t={t}
          additional
          done={() => setFactorKey((k) => k + 1)}
        />
      </section>
      <section
        className="founder-section"
        aria-labelledby="founder-review"
        hidden={current !== "founder-review"}
      >
        <h3 id="founder-review">{t("founderReview")}</h3>
        <Reports t={t} admin />
        <DiscoveryQueue t={t} />
        <TransferPhotos t={t} />
        <EnergyReview t={t} />
        <Corrections t={t} />
        {toOverview}
      </section>
      <section
        className="founder-section"
        aria-labelledby="founder-content"
        hidden={current !== "founder-content"}
      >
        <h3 id="founder-content">{t("founderContent")}</h3>
        {versions && <Studio t={t} versions={versions} ready={ready} />}
        {toOverview}
      </section>
      <section
        className="founder-section"
        aria-labelledby="founder-energy"
        hidden={current !== "founder-energy"}
      >
        <h3 id="founder-energy">{t("founderEnergy")}</h3>
        <CurrencyPolicy t={t} />
        <QuickAction t={t} />
        <Designer t={t} />
        <UploadPolicy t={t} />
        <DiscoveryPolicy t={t} />
        <Participation t={t} />
        {toOverview}
      </section>
      <section
        className="founder-section"
        aria-labelledby="founder-members"
        hidden={current !== "founder-members"}
      >
        <h3 id="founder-members">{t("members")}</h3>
        {unfinished && (
          <p>
            {t("unfinished")} · {unfinished.overHour}
            <br />
            {t("overMonth")} · {unfinished.overMonth}
          </p>
        )}
        <Estimates
          t={t}
          credit={members
            .filter((m) => m.status === "active" && m.role !== "founder")
            .map((m) => ({
              id: m.profile_id,
              name: m.profiles?.display_name ?? "",
              username: m.profiles?.username ?? "",
            }))}
        />
        <div className="founder-member-grid">
          {[...members]
            .sort(
              (a, b) =>
                Number(b.status === "pending") - Number(a.status === "pending"),
            )
            .map((m) => (
              <div
                key={m.profile_id}
                id={"member-" + m.profile_id}
                data-status={m.status}
              >
                {/* Labelled, because a display name can read like a status. */}
                <dl className="dates">
                  <div>
                    <dt>{t("display")}</dt>
                    <dd>
                      <bdi>{m.profiles?.display_name}</bdi>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("username")}</dt>
                    <dd>
                      <bdi>{m.profiles?.username}</bdi>
                    </dd>
                  </div>
                </dl>
                {m.applied_at && (
                  <p>
                    {t(m.application_method)} ·{" "}
                    {new Date(m.applied_at).toLocaleDateString()} · {t("terms")}{" "}
                    v{m.accepted_version}
                  </p>
                )}
                {m.joining_reason && (
                  <blockquote>{m.joining_reason}</blockquote>
                )}
                <details>
                  <summary>{t("decisions")}</summary>
                  {history
                    .filter((h) => h.entity === m.profile_id)
                    .map((h) => (
                      <p key={h.id}>
                        {new Date(h.created_at).toLocaleDateString()} ·{" "}
                        {t(h.old_value)} → {t(h.new_value)} {h.reason}
                      </p>
                    ))}
                </details>
                {grants && m.role !== "founder" && m.status === "active" && (
                  <Trust
                    t={t}
                    profile={m.profile_id}
                    grants={grants}
                    done={load}
                  />
                )}
                {m.role !== "founder" && (
                  <select
                    aria-label={
                      t("membershipStatus") +
                      " · " +
                      (m.profiles?.username || m.profiles?.display_name || "")
                    }
                    value={m.status}
                    onChange={(e) =>
                      act(
                        sb.rpc("set_membership", {
                          c: C,
                          p: m.profile_id,
                          s: e.target.value,
                        }),
                      )
                    }
                  >
                    {["pending", "active", "rejected", "suspended"].map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
        </div>
        <Recovery t={t} />
        <h4>{t("invites")}</h4>
        <label>
          {t("uses")}
          <input
            type="number"
            min="1"
            value={uses}
            onChange={(e) => setUses(+e.target.value)}
          />
        </label>
        <label>
          {t("expires")}
          <input
            type="datetime-local"
            value={expires}
            onChange={(e) => setExp(e.target.value)}
          />
        </label>
        <select
          aria-label={t("inviteApproval")}
          value={need}
          onChange={(e) => setNeed(e.target.value)}
        >
          <option value="">{t("byMode")}</option>
          <option value="true">{t("yes")}</option>
          <option value="false">{t("no")}</option>
        </select>
        <button
          className="primary"
          onClick={async () => {
            try {
              setOut(
                await must(
                  sb.rpc("create_invite", {
                    c: C,
                    n: uses,
                    expires: expires ? new Date(expires).toISOString() : null,
                    needs_approval: need ? need === "true" : null,
                  }),
                ),
              );
              await load();
            } catch {
              setOut(t("error"));
            }
          }}
        >
          {t("create")}
        </button>
        <p dir="ltr">{out}</p>
        {invites
          .filter((i) => !i.revoked_at)
          .map((i) => (
            <div key={i.id}>
              {t("uses")}: {i.uses_left}{" "}
              {i.expires_at && new Date(i.expires_at).toLocaleString()}{" "}
              {i.requires_approval != null &&
                t(i.requires_approval ? "yes" : "no")}
              <button
                className="danger"
                onClick={() =>
                  act(sb.rpc("revoke_invite", { c: C, invite_id: i.id }))
                }
              >
                {t("revoke")}
              </button>
            </div>
          ))}
        {toOverview}
      </section>
    </section>
  );
}
