import { useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Rate = { version: number; rate: number; created_at: string };
export function CurrencyPolicy({ t }: Screen) {
  const [rows, setRows] = useState<Rate[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const current = rows[0],
    rate = Number(draft);
  const valid =
    /^\d{1,13}(\.\d{1,3})?$/.test(draft) && rate >= 0.001 && rate <= 1e12;
  async function load(publish = false) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      if (publish && current)
        await must(
          sb.rpc("publish_currency", {
            c: C,
            expected: current.version,
            new_rate: draft,
            confirmed: true,
          }),
        );
      const data = await must(
        sb
          .from("currency_rates")
          .select("version,rate,created_at")
          .eq("community_id", C)
          .order("version", { ascending: false })
          .limit(20),
      );
      if (!data.length) throw Error();
      setRows(data);
      setDraft(String(data[0].rate));
    } catch {
      setError(true);
      setRows([]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="currencyPolicy"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>{t("currencyPolicy")}</summary>
      <p>{t("currencyHint")}</p>
      {error && <p role="alert">{t("decisionFailed")}</p>}
      <button type="button" disabled={busy} onClick={() => void load()}>
        {t("refreshNotices")}
      </button>
      {current && (
        <>
          <p>
            {t("currentRate")}{" "}
            <bdi dir="ltr">
              v{current.version} · 1 {t("pointsName")} ={" "}
              {current.rate.toLocaleString("en-US")} J
            </bdi>
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                valid &&
                rate !== current.rate &&
                confirm(
                  t("confirmPublish") +
                    "\n" +
                    t("currencyPolicy") +
                    " · " +
                    current.rate +
                    " → " +
                    draft +
                    " J / " + t("pointsName"),
                )
              )
                void load(true);
            }}
          >
            <label>
              {t("rate")}
              <input
                required
                inputMode="decimal"
                dir="ltr"
                maxLength={17}
                disabled={busy}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <p role="status">
              {valid ? (
                <>
                  {t("conversionPreview")}{" "}
                  <bdi dir="ltr">
                    1,000,000 J ≈ {Number((1e6 / rate).toPrecision(10))} {t("pointsName")}
                  </bdi>
                </>
              ) : (
                t("rateRange")
              )}
            </p>
            <button disabled={busy || !valid || rate === current.rate}>
              {t("publishRate")}
            </button>
          </form>
          <details>
            <summary>{t("rateHistory")}</summary>
            <ol>
              {rows.map((r) => (
                <li key={r.version}>
                  <bdi dir="ltr">
                    v{r.version} · {r.rate} J / {t("pointsName")} ·{" "}
                    {new Date(r.created_at).toISOString()}
                  </bdi>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </details>
  );
}
