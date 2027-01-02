import { Energy } from "../core/Energy";
import { useEffect, useState } from "react";
import { C, sb } from "../api";
import type { Screen } from "../core/types";

const fields = [
  "formula",
  "measurements",
  "assumptions",
  "references",
] as const;
export type Origin = {
  discovery: string;
  reviewed_at: string;
  calculation: Record<(typeof fields)[number], string>;
  boundary: string;
  joules: string;
};

export function Promotion({
  t,
  origin,
  choose,
}: Screen & { origin?: Origin; choose: (row?: Origin) => void }) {
  const [open, toggle] = useState(false);
  const [rows, list] = useState<Origin[]>([]);
  const [page, go] = useState(0);
  const [error, fail] = useState(false);
  const [busy, loading] = useState(false);
  useEffect(() => {
    if (!open || origin) return;
    let current = true;
    loading(true);
    fail(false);
    list([]);
    sb.from("discovery_energy")
      .select(
        "discovery,reviewed_at,calculation,boundary,joules::text,discovery_promotions()",
      )
      .eq("community_id", C)
      .eq("outcome", "approved")
      .is("discovery_promotions", null)
      .order("reviewed_at", { ascending: false })
      .order("discovery", { ascending: false })
      .range(page * 10, page * 10 + 10)
      .then(({ data, error }) => {
        if (current) {
          fail(!!error);
          list(data ?? []);
          loading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [open, page, origin]);
  const reference = (row: Origin) => (
    <article key={row.discovery}>
      <strong>
        {new Date(row.reviewed_at).toLocaleString(t("languageCode"))} ·{" "}
        <Energy t={t} joules={row.joules} exact /> · {t(row.boundary)}
      </strong>
      {fields.map((field) => (
        <p key={field}>
          {t("assessment_" + field)} · <bdi>{row.calculation[field]}</bdi>
        </p>
      ))}
      <button type="button" onClick={() => choose(origin ? undefined : row)}>
        {t(origin ? "unlinkDiscovery" : "useDiscovery")}
      </button>
    </article>
  );
  if (origin)
    return (
      <section>
        <h3>{t("privateCalculation")}</h3>
        {reference(origin)}
        <p>{t("promotionGuide")}</p>
      </section>
    );
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>{t("promotion")}</summary>
      {open && (
        <>
          <p>{t("promotionGuide")}</p>
          {error ? (
            <p role="alert">{t("error")}</p>
          ) : (
            !busy && !rows.length && <p>{t("noPromotion")}</p>
          )}
          {rows.slice(0, 10).map(reference)}
          {page > 0 && (
            <button type="button" onClick={() => go(page - 1)}>
              {t("newerReports")}
            </button>
          )}
          {rows.length > 10 && (
            <button type="button" onClick={() => go(page + 1)}>
              {t("olderReports")}
            </button>
          )}
        </>
      )}
    </details>
  );
}
