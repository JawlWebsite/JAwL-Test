import { ProofViewer } from "../energy/ProofViewer";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { sb, C, must } from "../api";
import type { Language, Screen } from "../core/types";
import { loadRecords, locate, type Notice, type Place } from "./notices";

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
  follow,
  counted,
  place: panel,
  reading,
}: Screen & {
  admin: boolean;
  active: boolean;
  /** Returns nothing when the place is not available in this navigation. */
  follow: (place: Place) => (() => void) | undefined;
  counted: (unread: number, requests: number) => void;
  /** Where the list of notices is drawn, and whether it is open. */
  place: HTMLElement | null;
  reading: boolean;
}) {
  const lang = t("languageCode") as Language;
  const [records, know] = useState<Awaited<ReturnType<typeof loadRecords>>>();
  const revision = useRef(0);
  const [notices, set] = useState<Notice[]>([]);
  const [requests, list] = useState<Request[]>([]);
  const [failed, fail] = useState(false);
  const [url, display] = useState("");
  async function load(quiet?: boolean) {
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
      // The next automatic refresh tries again.
      if (!quiet) fail(true);
    }
  }
  useEffect(() => {
    const again = () => void load();
    // New notices arrive while the page is open and in view.
    const refresh = () => {
      if (!document.hidden) void load(true);
    };
    again();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("reports-change", again);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("reports-change", again);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [admin]);
  useEffect(() => {
    counted(
      notices.filter((n) => !n.read_at).length,
      requests.filter((r) => !r.decision).length,
    );
  }, [notices, requests]);
  // Look records up only while the list is open. Until then notices link to nothing.
  useEffect(() => {
    if (!reading || !active || !notices.length) return;
    const current = ++revision.current;
    loadRecords(admin, t)
      .catch(() => [])
      .then((found) => {
        if (current === revision.current) know(found);
      });
    return () => {
      revision.current++;
    };
  }, [reading, active, admin, lang, notices.length]);
  const markRead = (n: Notice) =>
    must(sb.rpc("read_notice", { n: n.id }))
      .then(() => load())
      .catch(() => fail(true));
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
      {panel &&
        createPortal(
          <section className="notices">
            <h2>
              {t("notifications")} · {notices.filter((n) => !n.read_at).length}
            </h2>
        <button onClick={() => load()}>{t("refreshNotices")}</button>
        {notices.map((n) => {
          const place = records && locate(n, records, admin);
          const open = place && follow(place);
          return (
            <p
              key={n.id}
              className="notice"
              data-unread={!n.read_at || undefined}
            >
              <span>
                <strong>{t(n.kind)}</strong>{" "}
                <time dateTime={n.created_at}>
                  {new Date(n.created_at).toLocaleString(
                    lang === "he" ? "he-IL" : "en-GB",
                    { dateStyle: "medium", timeStyle: "short" },
                  )}
                </time>
              </span>
              {open && (
                <button
                  className="notice-link"
                  onClick={() => {
                    if (!n.read_at) void markRead(n);
                    open();
                  }}
                >
                  <bdi>{place.name || t(place.section)}</bdi>
                </button>
              )}
              {!n.read_at && (
                <button onClick={() => markRead(n)}>{t("markRead")}</button>
              )}
            </p>
          );
        })}
          </section>,
          panel,
        )}
      <details className="safety">
        <summary>
          {t("safety")} · {requests.filter((r) => !r.decision).length}
        </summary>
        {active && <RequestReview t={t} kind="concern" />}
        <RequestReview t={t} kind="deletion" />
        {requests.map((r) => (
          <article key={r.id} data-record={"request-" + r.id} className="card">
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
                      <button
                        className="danger"
                        onClick={() => resolve(r, true)}
                      >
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
