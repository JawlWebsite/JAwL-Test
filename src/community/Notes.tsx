import { useEffect, useRef, useState } from "react";
import { must, sb } from "../api";
import type { Screen } from "../core/types";
import { When, type Run } from "./shared";

type Note = { id: string; body: string; created_at: string };

/** Notes from the Founder that only the author of the record also sees. */
export function Notes({
  t,
  area,
  record,
  admin,
  pending,
  run,
}: Screen & {
  area: "forum" | "knowledge";
  record: string;
  admin: boolean;
  pending: boolean;
  run: Run;
}) {
  const [notes, show] = useState<Note[]>([]);
  const [failed, fail] = useState(false);
  const [text, write] = useState("");
  // The same text sent again after a lost reply is saved once.
  const id = useRef(crypto.randomUUID() as string);
  useEffect(() => {
    let current = true;
    const load = () =>
      must(sb.rpc("read_notes", { kind: area, record_id: record })).then(
        (rows) => {
          if (!current) return;
          show(rows);
          fail(false);
        },
        () => current && fail(true),
      );
    void load();
    window.addEventListener("forum-change", load);
    return () => {
      current = false;
      window.removeEventListener("forum-change", load);
    };
  }, [area, record]);
  async function send(approve: boolean) {
    const sent = await run(() =>
      must(
        sb.rpc("send_note", {
          note_id: id.current,
          kind: area,
          record_id: record,
          content: text.trim(),
          approve,
        }),
      ),
    );
    if (!sent) return;
    write("");
    id.current = crypto.randomUUID();
  }
  if (!admin && !notes.length && !failed) return null;
  return (
    <section className="notes">
      <h4>{t(admin ? "noteToAuthor" : "notesFromFounder")}</h4>
      <p>{t("notePrivate")}</p>
      {failed && <p role="alert">{t("error")}</p>}
      {notes.map((x) => (
        <div key={x.id}>
          <When t={t} at={x.created_at} />
          <p className="body" dir="auto">
            {x.body}
          </p>
        </div>
      ))}
      {admin && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(false);
          }}
        >
          <label>
            {t("noteText")}
            <textarea
              dir="auto"
              maxLength={1000}
              value={text}
              onChange={(e) => {
                write(e.target.value);
                id.current = crypto.randomUUID();
              }}
            />
          </label>
          <div className="row">
            {pending && (
              <button
                type="button"
                className="primary"
                disabled={!text.trim()}
                onClick={() => {
                  if (confirm(t("sure"))) void send(true);
                }}
              >
                {t("noteApprove")}
              </button>
            )}
            <button disabled={!text.trim()}>{t("noteSend")}</button>
          </div>
        </form>
      )}
    </section>
  );
}
