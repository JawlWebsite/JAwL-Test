import { useEffect, useRef, useState } from "react";
import { must, sb } from "../api";
import type { Screen } from "../core/types";

export function ProofViewer({
  t,
  path,
  close,
  loaded,
}: Screen & { path: string; close: () => void; loaded?: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [src, set] = useState("");
  const [failed, fail] = useState(false);
  const [large, zoom] = useState(false);
  useEffect(() => {
    const dialog = modal.current!;
    const controller = new AbortController();
    let url = "";
    const hide = () => dialog.close();
    const visibility = () => {
      if (document.hidden) hide();
    };
    dialog.showModal();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    // Use the current session and private Storage policy for every opening.
    must(
      sb.storage
        .from("jawl-proof")
        .download(path, {}, { cache: "no-store", signal: controller.signal }),
    )
      .then(async (blob) => {
        if (blob.size > 5242880 || blob.type !== "image/jpeg") throw Error();
        const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
        if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
          throw Error();
        if (controller.signal.aborted || !dialog.open) return;
        url = URL.createObjectURL(blob);
        set(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
    };
  }, [path]);
  return (
    <dialog ref={modal} aria-label={t("viewProof")} onClose={close}>
      <button className="close" onClick={() => modal.current?.close()}>{t("close")}</button>
      {failed ? (
        <p role="alert">{t("unavailable")}</p>
      ) : src ? (
        <>
          <button aria-pressed={large} onClick={() => zoom(!large)}>
            {t("enlargeProof")}
          </button>
          <div className="privateProof" tabIndex={0}>
            <img
              src={src}
              className={large ? "enlarged" : ""}
              alt={t("proof")}
              onLoad={loaded}
              onError={() => fail(true)}
            />
          </div>
        </>
      ) : (
        <p role="status">…</p>
      )}
    </dialog>
  );
}
