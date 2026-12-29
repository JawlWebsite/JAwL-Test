import { useEffect, useState } from "react";
import { must, sb } from "../api";
import type { Screen } from "../core/types";

/** Shown after each sign-in or page load while the member has no unused recovery code. */
export function CodesReminder({ t, open }: Screen & { open: () => void }) {
  const [missing, set] = useState(false);
  const [later, postpone] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () =>
      must(sb.rpc("has_recovery_codes"))
        .then((has) => live && set(has === false))
        // An older database has no answer. The page works without the reminder.
        .catch(() => {});
    load();
    window.addEventListener("codes-change", load);
    return () => {
      live = false;
      window.removeEventListener("codes-change", load);
    };
  }, []);
  if (!missing || later) return null;
  return (
    <section className="card codes-reminder" aria-labelledby="codes-reminder">
      <h3 id="codes-reminder">{t("noCodes")}</h3>
      <p>{t("noCodesWhy")}</p>
      <button className="primary" onClick={open}>
        {t("noCodesOpen")}
      </button>
      <button onClick={() => postpone(true)}>{t("noCodesLater")}</button>
    </section>
  );
}
