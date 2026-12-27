import { useEffect, useRef, useState } from "react";
import { must, sb } from "../api";
import type { Screen } from "../core/types";

export function RecoveryCodes({ t }: Screen) {
  const [codes, set] = useState<string[]>([]);
  const [busy, working] = useState(false);
  const [message, status] = useState("");
  const generation = useRef(0);
  const clear = () => {
    generation.current++;
    set([]);
  };
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", clear);
    return () => {
      generation.current++;
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", clear);
    };
  }, []);
  useEffect(() => {
    if (!codes.length) return;
    const timer = window.setTimeout(clear, 120000);
    return () => window.clearTimeout(timer);
  }, [codes]);
  async function update(create: boolean) {
    if (busy || !confirm(t(create ? "confirmRotate" : "revokeCodes"))) return;
    clear();
    const current = generation.current;
    working(true);
    status("");
    try {
      const result = await must(
        sb.rpc(create ? "new_recovery_codes" : "revoke_recovery_codes"),
      );
      if (!create) status("done");
      else if (current !== generation.current || document.hidden)
        status("codesHidden");
      else if (
        Array.isArray(result) &&
        result.length &&
        result.every((c) => typeof c === "string")
      )
        set(result);
      else status("codesUncertain");
    } catch (error) {
      // A refused rotation changed nothing: say so instead of the uncertain-result message.
      status(
        create && (error as { message?: string })?.message === "try later"
          ? "codesLimit"
          : "codesUncertain",
      );
    } finally {
      working(false);
      window.dispatchEvent(new Event("codes-change"));
    }
  }
  return (
    <section className="recoveryCodes">
      <button disabled={busy} onClick={() => update(true)}>
        {t("codes")}
      </button>
      <button className="danger" disabled={busy} onClick={() => update(false)}>
        {t("revokeCodes")}
      </button>
      {!!codes.length && (
        <>
          <p>{t("codePrivacy")}</p>
          <pre dir="ltr" translate="no">
            {codes.join("\n")}
          </pre>
          <button onClick={clear}>{t("hideCodes")}</button>
        </>
      )}
      {message && <p role="status">{t(message)}</p>}
    </section>
  );
}
