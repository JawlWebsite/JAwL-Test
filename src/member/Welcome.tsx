import type { ActionScreen } from "../core/types";
import { useState } from "react";
import { sb, C, must } from "../api";
import { Mark } from "../spiral/Seeds";

export function Welcome({
  t,
  done,
  heading,
}: ActionScreen & { heading?: string }) {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function enter() {
    setBusy(true);
    try {
      await must(sb.rpc("mark_welcomed", { c: C }));
      await done();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <section className="welcome">
      <Mark count={36} />
      <h2>{heading || t("welcome")}</h2>
      <strong>{t("subtitle")}</strong>
      <p>
        {t("active")}. {t("intro")}
      </p>
      <button className="primary" disabled={busy} onClick={enter}>
        {t("enter")}
      </button>
      {failed && <p role="alert">{t("error")}</p>}
    </section>
  );
}
