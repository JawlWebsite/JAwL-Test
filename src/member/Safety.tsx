import { ProofViewer } from "../energy/ProofViewer";
import { useState, useEffect } from "react";
import { sb, C, must } from "../api";
import type { Screen } from "../core/types";

type Request = {
  id: string;
  kind: string;
  target: string;
  details: string;
  requester: string;
  decision: string;
  reason: string;
  created_at: string;
};
type Notice = { id: string; kind: string; read_at: string; created_at: string };

export function RequestReview({
  t,
  kind,
  photo,
}: Screen & { kind: string; photo?: string }) {
  const [text, edit] = useState(""),
    [msg, message] = useState("");
  async function send() {
    try {
      await must(
        sb.rpc("ask_review", {
          c: C,
          category: kind,
          photo: photo ?? null,
          explanation: text,
        }),
      );
      edit("");
      message("submitted");
      window.dispatchEvent(new Event("reports-change"));
    } catch {
      message("error");
    }
  }
  return (
    <details>
      <summary>{t(kind)}</summary>
      {kind === "deletion" && <p>{t("preserve")}</p>}
      <textarea
        aria-label={t(kind)}
        value={text}
        maxLength={1000}
        onChange={(e) => edit(e.target.value)}
      />
      <button
        className={kind === "deletion" ? "danger" : "primary"}
        disabled={!text.trim()}
        onClick={send}
      >
        {t("send")}
      </button>
      <p role="status">{msg && t(msg)}</p>
    </details>
  );
}

export function Safety({
  t,
  admin,
  active,
}: Screen & { admin: boolean; active: boolean }) {
  const [notices, set] = useState<Notice[]>([]);
  const [requests, list] = useState<Request[]>([]);
  const [failed, fail] = useState(false);
  const [url, display] = useState("");
  async function load() {
    try {
      set(
        await must(
          sb
            .from("notifications")
            .select("*")
            .eq("community_id", C)
            .order("created_at", { ascending: false }),
        ),
      );
      list(
        await must(
          sb
            .from("safety_requests")
            .select("*")
            .eq("community_id", C)
            .order("created_at", { ascending: false }),
        ),
      );
      fail(false);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    load();
    window.addEventListener("reports-change", load);
    return () => window.removeEventListener("reports-change", load);
  }, [admin]);
  async function resolve(r: Request, hide: boolean) {
    const why = prompt(t("explainDecision"));
    if (!why?.trim()) return;
    try {
      await must(sb.rpc("resolve_request", { request_id: r.id, hide, why }));
      display("");
      window.dispatchEvent(new Event("reports-change"));
    } catch {
      fail(true);
    }
  }
  async function inspect(r: Request) {
    try {
      const find = (table: string) =>
        must(
          sb
            .from(table)
            .select("proof")
            .eq("community_id", C)
            .eq("photo_key", r.target)
            .maybeSingle(),
        );
      const row = (await find("reports")) ?? (await find("discoveries"));
      if (!row) throw Error();
      display(row.proof);
    } catch {
      fail(true);
    }
  }
  return (
    <>
      <details>
        <summary>
          {t("notifications")} · {notices.filter((n) => !n.read_at).length}
        </summary>
        <button onClick={load}>{t("refreshNotices")}</button>
        {notices.map((n) => (
          <p key={n.id} className="notice" data-unread={!n.read_at || undefined}>
            {new Date(n.created_at).toLocaleString()} · {t(n.kind)}
            {!n.read_at && (
              <button
                onClick={() =>
                  must(sb.rpc("read_notice", { n: n.id }))
                    .then(load)
                    .catch(() => fail(true))
                }
              >
                {t("markRead")}
              </button>
            )}
          </p>
        ))}
      </details>
      <details>
        <summary>
          {t("safety")} · {requests.filter((r) => !r.decision).length}
        </summary>
        {active && <RequestReview t={t} kind="concern" />}
        <RequestReview t={t} kind="deletion" />
        {requests.map((r) => (
          <article key={r.id} className="card">
            <strong>
              {t(r.kind)} · {new Date(r.created_at).toLocaleDateString()}
            </strong>
            <p>{r.details}</p>
            {r.decision ? (
              <p>
                {t(r.decision)} · {r.reason}
              </p>
            ) : (
              admin && (
                <>
                  {r.target && (
                    <>
                      <button onClick={() => inspect(r)}>
                        {t("viewProof")}
                      </button>
                      <button className="danger" onClick={() => resolve(r, true)}>
                        {t("hidePhoto")}
                      </button>
                    </>
                  )}
                  <button onClick={() => resolve(r, false)}>
                    {t("recordDecision")}
                  </button>
                </>
              )
            )}
          </article>
        ))}
        {admin && url && (
          <ProofViewer t={t} path={url} close={() => display("")} />
        )}
        {failed && <p role="alert">{t("error")}</p>}
      </details>
    </>
  );
}
