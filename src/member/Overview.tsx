import { useEffect, useState, type ReactNode } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, ModuleId, Screen } from "../core/types";
import { openRecord } from "../core/records";

type Entry = {
  id: string;
  list: string;
  proof: string;
  name: string;
  submitted: string;
  /** Text keys. Publication and energy are separate decisions. */
  states: string[];
};

function Thumb({ path, name }: { path: string; name: string }) {
  const [src, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    // The private Storage policy decides again on every load.
    must(
      sb.storage
        .from("jawl-proof")
        .download(path, {}, { cache: "no-store", signal: controller.signal }),
    )
      .then((blob) => {
        if (controller.signal.aborted) return;
        if (blob.size > 5242880 || blob.type !== "image/jpeg") throw Error();
        url = URL.createObjectURL(blob);
        set(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  return src && !failed ? (
    <img src={src} alt={name} onError={() => fail(true)} />
  ) : (
    <span className="thumb-empty">{failed ? "–" : "…"}</span>
  );
}

export function Overview({
  t,
  name,
  unread,
  requests,
  go,
  can,
  children,
}: Screen & {
  name?: { username: string; display_name: string };
  unread?: number;
  requests?: number;
  go: (tab: ModuleId) => void;
  can: (tab: ModuleId) => boolean;
  children: ReactNode;
}) {
  const lang = t("languageCode") as Language;
  const [balance, hold] = useState<string>();
  const [waiting, count] = useState<number>();
  const [recent, show] = useState<Entry[]>([]);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let revision = 0;
    const load = async () => {
      const current = ++revision;
      try {
        const me = await must(sb.rpc("me"));
        const own = (table: string, columns: string) =>
          sb
            .from(table)
            .select(columns)
            .eq("community_id", C)
            .eq("contributor", me);
        const [wallet, pending, undecided, reports, discoveries] =
          await Promise.all([
            must(sb.rpc("my_wallet", { c: C, before_id: null })),
            must(own("reports", "id").eq("status", "pending").limit(100)),
            must(
              own("discoveries", "id,discovery_energy()")
                .is("discovery_energy", null)
                .limit(100),
            ),
            must(
              own(
                "reports",
                "id,proof,status,submitted_at,share_members,photo_approved,action_versions(definition)",
              )
                .order("submitted_at", { ascending: false })
                .limit(6),
            ),
            must(
              own(
                "discoveries",
                "id,proof,description,submitted_at,discovery_energy(outcome),discovery_publications(approved),discovery_withdrawals(withdrawn_at)",
              )
                .order("submitted_at", { ascending: false })
                .limit(6),
            ),
          ]);
        if (current !== revision) return;
        hold(
          wallet?.assets?.find(
            (asset: { symbol: string }) => asset.symbol === "JAwL",
          )?.balance,
        );
        count((pending?.length ?? 0) + (undecided?.length ?? 0));
        const entries: Entry[] = [
          ...((reports ?? []) as any[]).map((r) => ({
            id: r.id,
            list: ".personal-photos .my-reports",
            proof: r.proof,
            name:
              (r.action_versions?.definition?.name as Copy | undefined)?.[
                lang
              ] ?? "",
            submitted: r.submitted_at,
            states: [
              r.status,
              ...(r.photo_approved && r.share_members
                ? ["discoveryShared"]
                : []),
            ],
          })),
          ...((discoveries ?? []) as any[]).map((d) => ({
            id: d.id,
            list: ".personal-photos .discoveries",
            proof: d.proof,
            name: d.description,
            submitted: d.submitted_at,
            states: [
              !d.discovery_energy
                ? "energyPending"
                : d.discovery_energy.outcome === "approved"
                  ? "energyApproved"
                  : d.discovery_energy.outcome === "rejected"
                    ? "energyRejected"
                    : "energyUndetermined",
              ...(d.discovery_publications && !d.discovery_withdrawals
                ? [
                    d.discovery_publications.approved
                      ? "discoveryShared"
                      : "discoveryDeclined",
                  ]
                : []),
            ],
          })),
        ];
        show(
          entries
            .filter((x) => x.proof)
            .sort((a, b) => Date.parse(b.submitted) - Date.parse(a.submitted))
            .slice(0, 6),
        );
        fail(false);
      } catch {
        if (current === revision) fail(true);
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      revision++;
      window.removeEventListener("reports-change", load);
    };
  }, [lang]);
  const figures: [string, ReactNode, (() => void) | undefined][] = [
    [
      "balance",
      balance === undefined ? undefined : <bdi>{balance} JAwL</bdi>,
      can("wallet") ? () => go("wallet") : undefined,
    ],
    ["unread", unread, () => openRecord(".notices")],
    ["openRequests", requests, () => openRecord(".safety")],
    ["pendingMine", waiting, () => openRecord(".personal-photos .my-reports")],
  ];
  return (
    <section className="personal-photos overview" aria-label={t("overview")}>
      <div className="side">
        <h2>{t("overview")}</h2>
        {name && (
          <p className="identity">
            <bdi>{name.display_name}</bdi>
            <bdi dir="ltr">@{name.username}</bdi>
          </p>
        )}
        <div className="metrics">
          {figures.map(
            ([label, value, open]) =>
              value !== undefined &&
              (open ? (
                <button key={label} type="button" onClick={open}>
                  <b>{value}</b> {t(label)}
                </button>
              ) : (
                <span key={label}>
                  <b>{value}</b> {t(label)}
                </span>
              )),
          )}
        </div>
        {failed && <p role="alert">{t("error")}</p>}
      </div>
      <div className="stage">
        <h3>{t("personalPhotos")}</h3>
        {!!recent.length && (
          <ul className="thumbs">
            {recent.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => openRecord(x.list, x.id)}>
                  <Thumb path={x.proof} name="" />
                  <strong dir="auto">{x.name || t("report")}</strong>
                  {x.states.map((state) => (
                    <span key={state}>{t(state)}</span>
                  ))}
                  <time dateTime={x.submitted}>
                    {new Date(x.submitted).toLocaleDateString(
                      lang === "he" ? "he-IL" : "en-GB",
                    )}
                  </time>
                </button>
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </section>
  );
}
