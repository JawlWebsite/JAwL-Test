import type { Screen, ActionScreen, Version, Method } from "../core/types";
import { useEffect, useState } from "react";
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
      {(!additional || qr) && (
        <>
          <input
            inputMode="numeric"
            placeholder={t("code")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button onClick={verify}>{t("send")}</button>
        </>
      )}
      <p>{msg}</p>
    </section>
  );
}

export function Founder({ t }: Screen) {
  const [factorKey, setFactorKey] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const [unfinished, setUnfinished] = useState(0);
  const [members, setM] = useState<any[]>([]),
    [invites, setI] = useState<any[]>([]),
    [versions, setV] = useState<Version[]>([]);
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
    setUnfinished(await must(sb.rpc("incomplete_registrations", { c: C })));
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
          .select("version,state,data")
          .eq("community_id", C)
          .order("version", { ascending: false }),
      ),
    );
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
  const live = versions.find((v) => v.state === "published"),
    top = versions[0]?.version ?? 0;
  return (
    <section>
      <Mfa
        key={factorKey}
        t={t}
        additional
        done={() => setFactorKey((k) => k + 1)}
      />
      <h3>{t("mode")}</h3>
      <select
        value={live?.data.registration_mode ?? "approval"}
        onChange={(e) =>
          confirm(t("sure")) &&
          act(
            sb.rpc("publish_config", {
              c: C,
              new_data: { ...live?.data, registration_mode: e.target.value },
              expected_version: top,
            }),
          )
        }
      >
        {["approval", "open", "invite", "invite_open", "closed"].map((m) => (
          <option key={m} value={m}>
            {t(m === "invite" ? "invite_approval" : m)}
          </option>
        ))}
      </select>
      <h3>{t("methods")}</h3>
      {(!ready.email || !ready.google) && <p>{t("providerSetup")}</p>}
      {(["username", "email", "google"] as Method[]).map((k) => {
        const all = {
          username: true,
          email: false,
          google: false,
          ...live?.data.methods,
        };
        return (
          <label key={k}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              disabled={k !== "username" && !ready[k] && !all[k]}
              checked={all[k]}
              onChange={() =>
                confirm(t("sure")) &&
                act(
                  sb.rpc("publish_config", {
                    c: C,
                    new_data: {
                      ...live?.data,
                      methods: { ...all, [k]: !all[k] },
                    },
                    expected_version: top,
                  }),
                )
              }
            />{" "}
            {t(k)}{" "}
          </label>
        );
      })}
      {versions
        .filter((v) => v.state === "retired")
        .slice(0, 5)
        .map((v) => (
          <button
            key={v.version}
            onClick={() =>
              confirm(t("sure")) &&
              act(
                sb.rpc("rollback_config", {
                  c: C,
                  to_version: v.version,
                  expected_version: top,
                }),
              )
            }
          >
            {t("history")} {v.version}
          </button>
        ))}
      <h3>{t("members")}</h3>
      <p>
        {t("unfinished")} {unfinished}
      </p>
      {members.map((m) => (
        <div key={m.profile_id}>
          {m.profiles?.display_name} ({m.profiles?.username})
          {m.applied_at && (
            <p>
              {t(m.application_method)} ·{" "}
              {new Date(m.applied_at).toLocaleDateString()} · {t("terms")} v
              {m.accepted_version}
            </p>
          )}
          {m.joining_reason && <blockquote>{m.joining_reason}</blockquote>}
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
          {m.role !== "founder" && (
            <select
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
      <h3>{t("invites")}</h3>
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
      <select value={need} onChange={(e) => setNeed(e.target.value)}>
        <option value="">{t("byMode")}</option>
        <option value="true">{t("yes")}</option>
        <option value="false">{t("no")}</option>
      </select>
      <button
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
              onClick={() =>
                act(sb.rpc("revoke_invite", { c: C, invite_id: i.id }))
              }
            >
              {t("revoke")}
            </button>
          </div>
        ))}
    </section>
  );
}
