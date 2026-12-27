import { useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Found = {
  username: string;
  display_name: string;
  created_at: string;
  approved: boolean;
};

/** The Founder types the code the member gave them. There is no list to approve by mistake. */
export function Recovery({ t }: Screen) {
  const [code, setCode] = useState("");
  const [found, set] = useState<Found>();
  const [why, setWhy] = useState("");
  const [busy, work] = useState(false);
  const [message, say] = useState("");
  const run = async (step: () => Promise<void>) => {
    if (busy) return;
    work(true);
    say("");
    await step().catch(() => say("error"));
    work(false);
  };
  const read = async () => {
    const row = (await must(
      sb.rpc("read_recovery", { c: C, request_code: code }),
    )) as Found | null;
    set(row ?? undefined);
    if (!row) say("assistNone");
  };
  const approve = async () => {
    await must(
      sb.rpc("approve_recovery", { c: C, request_code: code, why }),
    );
    setWhy("");
    await read();
  };
  return (
    <section className="founder-recovery">
      <h4>{t("assistTitle")}</h4>
      <p>{t("assistFounder")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(read);
        }}
      >
        <input
          aria-label={t("assistCodeField")}
          placeholder={t("assistCodeField")}
          dir="ltr"
          autoComplete="off"
          maxLength={20}
          required
          value={code}
          onChange={(e) => {
            // A different code needs its own check.
            setCode(e.target.value);
            set(undefined);
            setWhy("");
            say("");
          }}
        />
        <button disabled={busy}>{t("assistCheck")}</button>
      </form>
      {found && (
        <>
          <dl className="dates">
            <div>
              <dt>{t("display")}</dt>
              <dd>
                <bdi>{found.display_name}</bdi>
              </dd>
            </div>
            <div>
              <dt>{t("username")}</dt>
              <dd>
                <bdi>{found.username}</bdi>
              </dd>
            </div>
            <div>
              <dt>{t("assistSent")}</dt>
              <dd>{new Date(found.created_at).toLocaleString()}</dd>
            </div>
          </dl>
          {found.approved ? (
            <p role="status">{t("assistApproved")}</p>
          ) : (
            <>
              <textarea
                maxLength={500}
                aria-label={t("assistWhy")}
                placeholder={t("assistWhy")}
                value={why}
                onChange={(e) => setWhy(e.target.value)}
              />
              <button
                className="primary"
                disabled={busy || !why.trim()}
                onClick={() => run(approve)}
              >
                {t("assistApprove")}
              </button>
            </>
          )}
        </>
      )}
      {message && <p role="status">{t(message)}</p>}
    </section>
  );
}
