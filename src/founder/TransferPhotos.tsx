import { useEffect, useState } from "react";
import { must, sb } from "../api";
import { Pager } from "../core/Pager";
import { Thumb } from "../core/photo";
import type { Screen } from "../core/types";
import { ProofViewer } from "../energy/ProofViewer";
import { pageOf, readPage, useReveal, waiting } from "./queues";

type Row = {
  id: string;
  reason: string | null;
  photo: string;
  submitted_at: string;
};
const size = 10;

/** Photos that members chose to share from a transfer, before the Spiral shows them. */
export function TransferPhotos({ t }: Screen) {
  const [rows, list] = useState<Row[]>([]);
  const [total, count] = useState(0);
  const [page, go] = useState(0);
  const [open, expand] = useState(false);
  const [failed, fail] = useState(false);
  const [busy, working] = useState(false);
  const [viewing, view] = useState<string>();
  const panel = useReveal("transfer-photo-", async (id) => {
    const found = await pageOf(waiting.transferPhotos, id, size);
    if (found !== undefined) go(found);
  });
  useEffect(() => {
    if (!open) return;
    let revision = 0;
    const load = async () => {
      const current = ++revision;
      try {
        const result = await readPage<Row>(
          waiting.transferPhotos("id,reason,photo,submitted_at"),
          page * size,
          size,
        );
        if (current !== revision) return;
        if (!result.rows.length && page) return go(0);
        list(result.rows);
        count(result.total);
        fail(false);
      } catch {
        if (current === revision) fail(true);
      }
    };
    void load();
    window.addEventListener("reports-change", load);
    return () => {
      revision++;
      window.removeEventListener("reports-change", load);
    };
  }, [open, page]);
  async function decide(p: string, approve: boolean) {
    working(true);
    try {
      await must(sb.rpc("review_transfer_photo", { p, approve }));
      window.dispatchEvent(new Event("reports-change"));
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <details
      ref={panel}
      className="transferPhotos"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>{t("transferPhotos")}</summary>
      <p>{t("transferPhotosHelp")}</p>
      {failed && <p role="alert">{t("error")}</p>}
      <Pager
        t={t}
        page={page}
        size={size}
        shown={rows.length}
        total={total}
        go={go}
        oldestFirst
      />
      {rows.map((row) => (
        <article key={row.id} id={"transfer-photo-" + row.id} className="card">
          <button
            type="button"
            className="transfer-thumb"
            aria-label={t("viewProof")}
            onClick={() => view(row.photo)}
          >
            <Thumb path={row.photo} name={t("transferPhoto")} />
          </button>
          {row.reason && <p dir="auto">{row.reason}</p>}
          <div className="row">
            <button
              className="primary"
              disabled={busy}
              onClick={() => decide(row.id, true)}
            >
              {t("showInSpiral")}
            </button>
            <button disabled={busy} onClick={() => decide(row.id, false)}>
              {t("keepPrivate")}
            </button>
          </div>
        </article>
      ))}
      {viewing && (
        <ProofViewer t={t} path={viewing} close={() => view(undefined)} />
      )}
    </details>
  );
}
