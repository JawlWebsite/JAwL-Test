import { useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";

type Reward = {
  receipt: string;
  report: string;
  member: string;
  username: string;
  action: Copy;
  version: number;
  approved: string;
  points: string;
  corrected: string | null;
};

// Never convert ledger decimals or receipt IDs to floating point.
function thousandths(value: string) {
  if (!/^\d{1,13}(\.\d{1,3})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  return BigInt(whole) * 1000n + BigInt(decimal.padEnd(3, "0"));
}

export function Corrections({ t }: Screen) {
  const [rows, set] = useState<Reward[]>([]);
  const [selected, pick] = useState<Reward | null>(null);
  const [amount, enter] = useState(""),
    [reason, note] = useState("");
  const [busy, working] = useState(false),
    [error, fail] = useState(""),
    [receipt, save] = useState("");
  const [more, hasMore] = useState(false);
  const old = thousandths(selected?.points ?? ""),
    next = thousandths(amount);
  const debit = old !== null && next !== null && next < old ? old - next : null;
  const exact =
    debit === null
      ? ""
      : String(debit / 1000n) + "." + String(debit % 1000n).padStart(3, "0");
  async function load(cursor?: string) {
    working(true);
    fail("");
    save("");
    pick(null);
    try {
      const page: Reward[] = await must(
        sb.rpc("reward_history", { c: C, before_id: cursor ?? null }),
      );
      if (!Array.isArray(page)) throw Error();
      set(cursor ? [...rows, ...page] : page);
      hasMore(page.length === 25);
    } catch {
      set([]);
      hasMore(false);
      fail("error");
    } finally {
      working(false);
    }
  }
  async function correct() {
    if (!selected || !debit || !reason.trim()) return;
    if (
      !confirm(
        [
          t("correctionConfirm"),
          selected.username + " · #" + selected.receipt,
          selected.points + " → " + amount + " " + t("pointsName"),
          t("debit") + " " + exact + " " + t("pointsName"),
          reason.trim(),
        ].join("\n"),
      )
    )
      return;
    working(true);
    fail("");
    try {
      const result = await must(
        sb.rpc("correct_reward", {
          report_id: selected.report,
          expected_points: selected.points,
          corrected_points: amount,
          why: reason.trim(),
        }),
      );
      save(result);
      set(
        rows.map((x) =>
          x.report === selected.report ? { ...x, corrected: amount } : x,
        ),
      );
      pick(null);
      note("");
      enter("");
      window.dispatchEvent(new Event("reports-change"));
    } catch (e) {
      const message =
        typeof e === "object" && e && "message" in e ? e.message : "";
      fail(
        message === "insufficient balance"
          ? "lowCorrectionBalance"
          : message === "reward already corrected"
            ? "alreadyCorrected"
            : "unresolved",
      );
    } finally {
      working(false);
    }
  }
  return (
    <details className="corrections">
      <summary>{t("rewardCorrections")}</summary>
      <p>{t("correctionHelp")}</p>
      <fieldset disabled={busy}>
        <button onClick={() => load()}>{t("loadRewards")}</button>
        {rows.map((row) => (
          <article key={row.receipt}>
            <h4>
              {row.action[t("languageCode") as Language]} · v{row.version} · #
              {row.receipt}
            </h4>
            <p>
              {row.member} · <bdi>@{row.username}</bdi> ·{" "}
              {new Date(row.approved).toLocaleString()}
            </p>
            <p dir="ltr">
              {row.points} {t("pointsName")}{" "}
              {row.corrected !== null && <>→ {row.corrected} {t("pointsName")}</>}
            </p>
            {row.corrected === null && (
              <button
                onClick={() => {
                  pick(row);
                  enter("");
                  note("");
                  fail("");
                  save("");
                }}
              >
                {t("reduceReward")}
              </button>
            )}
            {selected?.report === row.report && (
              <>
                <label>
                  {t("correctedTotal")}
                  <input
                    inputMode="decimal"
                    dir="ltr"
                    maxLength={17}
                    value={amount}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <label>
                  {t("correctionReason")}
                  <textarea
                    maxLength={500}
                    value={reason}
                    onChange={(e) => note(e.target.value)}
                  />
                </label>
                {debit !== null ? (
                  <p>
                    {t("debit")} · <bdi>{exact} {t("pointsName")}</bdi>
                  </p>
                ) : (
                  amount && <p>{t("invalidAmount")}</p>
                )}
                <button className="danger" disabled={!debit || !reason.trim()} onClick={correct}>
                  {t("confirmCorrection")}
                </button>
              </>
            )}
          </article>
        ))}
        {more && (
          <button onClick={() => load(rows[rows.length - 1].receipt)}>
            {t("more")}
          </button>
        )}
      </fieldset>
      {error && <p role="alert">{t(error)}</p>}
      {receipt && (
        <p role="status">
          {t("receipt")} #{receipt}
        </p>
      )}
    </details>
  );
}
