import { PhotoLayout } from "./PhotoLayout";
import { Mark } from "./Seeds";
import type { Navigation } from "../core/types";
import { RequestReview } from "../member/Safety";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Copy, Language, Screen } from "../core/types";
import { C, must, sb } from "../api";
import { energy, kwh } from "../core/number";
import { Energy } from "../core/Energy";
import { total } from "../core/total";

const Assessment = lazy(() => import("../energy/Assessment"));
type Photo = {
  key: string;
  name?: string;
  action?: Copy;
  profile?: { id: string; name: Copy };
  submitted?: string;
  assessment?: "pending" | "rejected" | "undetermined" | "approved";
  joules?: string | null;
  points?: string | null;
  fields?: { key: string; unit: string; label: Copy }[];
  quantities?: Record<string, number>;
  /** A photo of a transfer. It never carries names. */
  transfer?: boolean;
  reason?: string | null;
  conditional?: boolean;
  /** Only while the transfer is conditional. */
  amount?: string | null;
  /** The viewer sent it or receives it. */
  mine?: boolean;
};
type Feed = {
  photos: Photo[];
  members: number;
  issued: string;
  actions: number;
  energy: Record<string, string>;
};

function Picture({
  item,
  large = false,
  t,
}: Screen & { item: Photo; large?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [url, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    let stale = false,
      objectURL = "";
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      observer.disconnect();
      must(sb.functions.invoke("photo", { body: { key: item.key, large } }))
        .then((data) => {
          if (stale) return;
          if (!(data instanceof Blob)) throw Error();
          objectURL = URL.createObjectURL(
            data.slice(0, data.size, "image/jpeg"),
          );
          set(objectURL);
        })
        .catch(() => {
          if (!stale) fail(true);
        });
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      stale = true;
      observer.disconnect();
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [item.key, large]);
  return (
    <span ref={ref} className="picture">
      {url ? (
        <img
          src={url}
          alt={item.action?.[t("languageCode") as Language] || t("sharedPhoto")}
        />
      ) : failed ? (
        t("unavailable")
      ) : (
        "…"
      )}
    </span>
  );
}

function EnergyStatus({ item, t }: Screen & { item: Photo }) {
  // Older catalog projections have no assessment field. A known zero is valid.
  if (item.assessment === "pending") return <p>{t("energyPending")}</p>;
  if (item.assessment === "rejected") return <p>{t("energyRejected")}</p>;
  if (item.assessment === "undetermined")
    return <p>{t("energyUndetermined")}</p>;
  if (
    (item.assessment !== undefined && item.assessment !== "approved") ||
    !item.joules?.trim() ||
    (item.points !== null && !item.points?.trim())
  )
    return <p>{t("unavailable")}</p>;
  return (
    <p>
      {t("approved")} ·{" "}
      <Energy t={t} joules={item.joules} />
      {item.points !== null && (
        <>
          {" · "}
          <bdi>{item.points + " " + t("pointsName")}</bdi>
        </>
      )}
      {item.points === null && " · " + t("pointsWaiting")}
    </p>
  );
}

function Transfer({ item, t }: Screen & { item: Photo }) {
  const [msg, message] = useState("");
  const [busy, working] = useState(false);
  async function pay() {
    const sum = item.amount + " " + t("pointsName");
    if (!confirm(t("payPledge") + " · " + sum)) return;
    working(true);
    message("");
    const { error } = await sb.rpc("pay_pledge", { p: item.key });
    working(false);
    if (error)
      return message(
        error.message.includes("insufficient balance") ? "pledgeLow" : "error",
      );
    window.dispatchEvent(new Event("reports-change"));
  }
  return (
    <>
      <h2>{t(item.conditional ? "pledge" : "transfer")}</h2>
      {item.reason && <p dir="auto">{item.reason}</p>}
      <p>{new Date(item.submitted!).toLocaleDateString()}</p>
      {item.conditional && (
        <p>
          <bdi>
            {item.amount} {t("pointsName")}
          </bdi>
        </p>
      )}
      {item.conditional && !item.mine && (
        <button className="primary" disabled={busy} onClick={pay}>
          {t("payPledge")}
        </button>
      )}
      {msg && <p role="alert">{t(msg)}</p>}
    </>
  );
}

function Viewer({
  item,
  shared,
  close,
  t,
}: Screen & { item: Photo; shared: Photo[]; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const lang = t("languageCode") as Language;
  // A photo the Founder added has no name until the member agrees to one.
  const detailed = !!(item.name || item.submitted);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  return (
    <dialog
      ref={modal}
      className="photo-dialog"
      onClose={close}
      aria-label={t("sharedPhoto")}
    >
      <button className="close" onClick={close}>
        {t("close")}
      </button>
      <Picture item={item} large t={t} />
      {detailed && <RequestReview t={t} kind="photo" photo={item.key} />}
      {!detailed && item.assessment && <EnergyStatus item={item} t={t} />}
      {item.transfer && <Transfer item={item} t={t} />}
      {detailed && !item.transfer && (
        <>
          <h2>{item.action?.[lang] ?? t("discovery")}</h2>
          <p>
            {item.name && item.name + " · "}
            {new Date(item.submitted!).toLocaleDateString()}
          </p>
          {item.fields?.map((f) => (
            <p key={f.key}>
              {f.label[lang]} · {item.quantities?.[f.key]} {f.unit}
            </p>
          ))}
          <EnergyStatus item={item} t={t} />
          {item.profile && (
            <details>
              <summary>{t("publicProfile")}</summary>
              <h3>{item.profile.name[lang]}</h3>
              {shared
                .filter((photo) => photo.profile?.id === item.profile?.id)
                .map((photo) => (
                  <figure key={photo.key}>
                    <Picture item={photo} t={t} />
                    <figcaption>
                      {photo.action?.[lang] ?? t("discovery")}
                    </figcaption>
                  </figure>
                ))}
            </details>
          )}
          {item.assessment && (
            <Suspense fallback={null}>
              <Assessment
                key={item.key}
                t={t}
                photo={item.key}
                closed={item.assessment !== "pending"}
              />
            </Suspense>
          )}
        </>
      )}
    </dialog>
  );
}

export function Spiral({
  t,
  nav,
  open,
}: Screen & { nav?: Navigation; open?: { key: string } }) {
  const [feed, set] = useState<Feed>();
  const [grid, toggle] = useState(nav?.layout === "grid"),
    [zoom, scale] = useState(nav?.scale ?? 1);
  const [selected, view] = useState<string>();
  const [error, fail] = useState(false);
  const [more, hasMore] = useState(false);
  const root = useRef<HTMLElement>(null);
  const request = useRef(0);
  async function load(after?: string) {
    const sequence = ++request.current;
    try {
      const data: Feed = await must(
        sb.rpc("spiral", { c: C, after_key: after ?? null }),
      );
      if (sequence !== request.current) return;
      if (!Array.isArray(data?.photos)) throw Error();
      hasMore(data.photos.length === 24);
      set((old) => {
        const byKey = new Map(
          (after ? old?.photos : [])?.map((p) => [p.key, p]),
        );
        for (const photo of data.photos) byKey.set(photo.key, photo);
        return { ...data, photos: [...byKey.values()] };
      });
      fail(false);
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    const reload = () => {
      view(undefined);
      void load();
    };
    reload();
    window.addEventListener("reports-change", reload);
    return () => {
      request.current++;
      window.removeEventListener("reports-change", reload);
    };
  }, []);
  const photos = feed?.photos ?? [];
  const joules = total(Object.values(feed?.energy ?? {}));
  // A notice can ask for one photo. Honor it once, when that photo is loaded.
  const asked = useRef<string>(undefined);
  useEffect(() => {
    asked.current = open?.key;
  }, [open]);
  useEffect(() => {
    if (!asked.current || !photos.some((p) => p.key === asked.current)) return;
    view(asked.current);
    asked.current = undefined;
  }, [feed, open]);
  const item = photos.find((photo) => photo.key === selected);

  return (
    <section ref={root} className="spiral">
      <h2>{t("spiral")}</h2>
      {feed && (
        <div className="metrics">
          <span>
            <b>{feed.members}</b>
            {t("members")}
          </span>
          <span>
            <b>{feed.actions}</b>
            {t("myActions")}
          </span>
          {!!Object.keys(feed.energy).length && (
            <span>
              <b>
                <bdi dir="ltr">{kwh(joules)}</bdi>
              </b>
              {t("kwhSaved")}
            </span>
          )}
        </div>
      )}
      {!photos.length ? (
        <div className="viewport" data-background={nav?.background}>
          <div className="sprout">
            <Mark count={40} />
            <p>{t(error ? "unavailable" : "firstPhoto")}</p>
          </div>
        </div>
      ) : (
        <PhotoLayout
          nav={nav}
          grid={grid}
          zoom={zoom}
          onZoom={scale}
          count={photos.length}
          label={t("spiral")}
          render={(i, style) => (
            <button
              key={photos[i].key}
              aria-label={
                t("sharedPhoto") +
                " " +
                (i + 1) +
                (photos[i].conditional ? " · " + t("onCondition") : "")
              }
              className={photos[i].conditional ? "conditional" : undefined}
              style={style}
              onClick={() => view(photos[i].key)}
            >
              <Picture item={photos[i]} t={t} />
            </button>
          )}
        />
      )}
      {more && (
        <button onClick={() => load(photos.at(-1)?.key)}>{t("more")}</button>
      )}
      {feed && (
        <details className="spiral-tools">
          <summary>{t("moreOptions")}</summary>
          {!!photos.length && (
            <div className="row">
              <button onClick={() => toggle(!grid)}>
                {t(grid ? "spiral" : "grid")}
              </button>
              {!grid && (
                <>
                  <button
                    disabled={zoom <= 1}
                    aria-label={t("smaller")}
                    onClick={() => scale(Math.max(1, zoom - 0.5))}
                  >
                    −
                  </button>
                  <button
                    disabled={zoom >= 3}
                    aria-label={t("larger")}
                    onClick={() => scale(Math.min(3, zoom + 0.5))}
                  >
                    +
                  </button>
                </>
              )}
              {document.fullscreenEnabled && (
                <button
                  aria-label={t("fullscreen")}
                  onClick={() =>
                    document.fullscreenElement
                      ? document.exitFullscreen()
                      : root.current?.requestFullscreen()
                  }
                >
                  ⛶
                </button>
              )}
            </div>
          )}
          <p>
            {t("issued")} · <bdi>{feed.issued}</bdi>
          </p>
          {/* One total. The wallet and the dashboard keep it by kind of energy. */}
          {!!Object.keys(feed.energy).length && (
            <p>
              <bdi dir="ltr">{energy(joules).text}</bdi>
            </p>
          )}
        </details>
      )}
      {item && (
        <Viewer
          item={item}
          shared={photos}
          close={() => view(undefined)}
          t={t}
        />
      )}
    </section>
  );
}
