import { RequestReview } from "../member/Safety";
import { useEffect, useRef, useState } from "react";
import type { Copy, Language, Screen } from "../core/types";
import { C, must, sb } from "../api";

type Photo = {
  key: string;
  name?: string;
  action?: Copy;
  submitted?: string;
  joules?: string;
  points?: string;
  fields?: { key: string; unit: string; label: Copy }[];
  quantities?: Record<string, number>;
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

function Viewer({
  item,
  close,
  t,
}: Screen & { item: Photo; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const lang = t("languageCode") as Language;
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  return (
    <dialog ref={modal} onClose={close} aria-label={t("sharedPhoto")}>
      <button onClick={close}>{t("close")}</button>
      <Picture item={item} large t={t} />
      {item.name && <RequestReview t={t} kind="photo" photo={item.key} />}
      {item.name && (
        <>
          <h2>{item.action?.[lang]}</h2>
          <p>
            {item.name} · {new Date(item.submitted!).toLocaleDateString()}
          </p>
          {item.fields?.map((f) => (
            <p key={f.key}>
              {f.label[lang]} · {item.quantities?.[f.key]} {f.unit}
            </p>
          ))}
          <p>
            {t("approved")} · {item.joules} J · {item.points} JAwL
          </p>
        </>
      )}
    </dialog>
  );
}

export function Spiral({ t }: Screen) {
  const [feed, set] = useState<Feed>();
  const [grid, toggle] = useState(false),
    [zoom, scale] = useState(1);
  const [item, view] = useState<Photo>();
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
      set((old) =>
        after && old
          ? { ...data, photos: [...old.photos, ...data.photos] }
          : data,
      );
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
  const size = Math.max(300, Math.sqrt(photos.length) * 78);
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
            {t("approvedActions")}
          </span>
          <span>
            <b>{feed.issued}</b>
            {t("issued")}
          </span>
          {Object.entries(feed.energy).map(([boundary, total]) => (
            <span key={boundary}>
              <b>{total} J</b>
              {t(boundary)}
            </span>
          ))}
        </div>
      )}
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
                onClick={() => scale(zoom - 0.5)}
              >
                −
              </button>
              <button
                disabled={zoom >= 3}
                aria-label={t("larger")}
                onClick={() => scale(zoom + 0.5)}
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
      <div className="viewport" tabIndex={0} aria-label={t("spiral")}>
        {!photos.length ? (
          <div className="sprout">
            <svg viewBox="-110 -110 220 220" width="160" aria-hidden="true">
              {Array.from({ length: 64 }, (_, i) => (
                <ellipse
                  key={i}
                  transform={`rotate(${i * 21}) translate(${5 + i * 1.45}) rotate(55)`}
                  rx={2 + i * 0.17}
                  ry={1 + i * 0.08}
                  fill={`hsl(${165 - i * 1.25} 44% ${30 + i * 0.48}%)`}
                />
              ))}
            </svg>
            <p>{t(error ? "unavailable" : "firstPhoto")}</p>
          </div>
        ) : (
          <div
            className={grid ? "gallery" : "orbit"}
            style={
              grid
                ? {}
                : { width: size * zoom, minWidth: "100%", aspectRatio: "1" }
            }
          >
            {photos.map((p, i) => {
              const angle = i * 2.39996323;
              const radius = 42 * Math.sqrt(i / Math.max(1, photos.length - 1));
              return (
                <button
                  key={p.key}
                  aria-label={t("sharedPhoto") + " " + (i + 1)}
                  style={
                    grid
                      ? {}
                      : {
                          left: 50 + radius * Math.cos(angle) + "%",
                          top: 50 + radius * Math.sin(angle) + "%",
                          width: 55 * zoom,
                        }
                  }
                  onClick={() => view(p)}
                >
                  <Picture item={p} t={t} />
                </button>
              );
            })}
          </div>
        )}
      </div>
      {more && (
        <button onClick={() => load(photos.at(-1)?.key)}>{t("more")}</button>
      )}
      {item && <Viewer item={item} close={() => view(undefined)} t={t} />}
    </section>
  );
}
