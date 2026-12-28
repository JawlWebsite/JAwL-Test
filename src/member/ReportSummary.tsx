import { useEffect, useState } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";
import { SAVED_NAME } from "../core/name";

export function ReportSummary({ t }: Screen) {
  const [wallet, setWallet] = useState<{ assets: { symbol: string; balance: string }[]; savings: Record<string, string> }>();
  useEffect(() => {
    let active = true;
    const load = () => {
      must(sb.rpc("my_wallet", { c: C, before_id: null }))
        .then((value) => { if (active) setWallet(value); })
        .catch(() => { if (active) setWallet(undefined); });
    };
    load();
    window.addEventListener("reports-change", load);
    return () => { active = false; window.removeEventListener("reports-change", load); };
  }, []);
  const balance = wallet?.assets.find((asset) => asset.symbol === SAVED_NAME)?.balance;
  const savings = wallet && Object.values(wallet.savings).reduce((sum, value) => sum + Number(value || 0), 0);
  if (!wallet || balance === undefined) return null;
  return <div className="report-summary metrics" aria-label={t("wallet")}>
    <div><span>{t("wallet")}</span><strong><bdi>{balance}</bdi> {t("pointsName")}</strong></div>
    {Number.isFinite(savings) && <div><span>{t("finalJoules")}</span><strong><bdi>{new Intl.NumberFormat(t("languageCode") === "he" ? "he-IL" : "en-US", { maximumFractionDigits: 0 }).format(savings!)}</bdi> J</strong></div>}
  </div>;
}
