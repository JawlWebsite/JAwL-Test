import type { ActionScreen } from "../core/types";
import { useState } from "react";
import { sb, C, must } from "../api";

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
      <svg viewBox="-100 -100 200 200" aria-hidden="true" width="180">
        {Array.from({ length: 36 }, (_, i) => (
          <ellipse
            key={i}
            transform={`rotate(${i * 26}) translate(${9 + i * 2.25}) rotate(40)`}
            rx={2 + i * 0.24}
            ry={1 + i * 0.14}
            fill={`hsl(${165 - i * 1.8} 48% ${34 + i * 0.5}%)`}
          />
        ))}
      </svg>
      <h2>{heading || t("welcome")}</h2>
      <strong>{t("subtitle")}</strong>
      <p>
        {t("active")}. {t("intro")}
      </p>
      <button disabled={busy} onClick={enter}>
        {t("enter")}
      </button>
      {failed && <p role="alert">{t("error")}</p>}
    </section>
  );
}
