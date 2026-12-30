import { useEffect, useRef, useState } from "react";
import type { Copy, Language, Screen } from "../core/types";
import { sb, must, C } from "../api";
import { SAVED_NAME, named } from "../core/name";
import { PhotoPicker, sendPhoto } from "../core/photo";
import { ProofViewer } from "../energy/ProofViewer";

type Asset = {
  id: string;
  symbol: string;
  balance: string;
  precision: number;
  earned: string;
  eligible: boolean;
  transferable: boolean;
};
type Transaction = {
  id: string;
  type: string;
  symbol: string;
  created_at: string;
  incoming: boolean;
  counterparty?: Copy;
  amount: string;
  reason?: string;
  photo?: string;
};
type Summary = {
  assets: Asset[];
  savings: Record<string, string>;
  pending: string;
  activity: Transaction[];
};
type Recipient = { profile_id: string; username: string; display_name: string };

const photoProblems: Record<string, string> = {
  "Demo photo limit": "photoQuota",
  photoInput: "photoInput",
  photoDecode: "photoDecode",
  photoTooLarge: "photoTooLarge",
  photoUpload: "photoUpload",
  photoVerify: "storePhotoUsed",
};

function units(amount: string, precision: number) {
  const [whole, fraction = ""] = amount.split(".");
  if (!/^\d{1,35}(\.\d+)?$/.test(amount) || fraction.length > precision)
    throw Error();
  return BigInt(whole + fraction.padEnd(precision, "0"));
}

function Send({
  t,
  asset,
  refresh,
  sender,
}: Screen & { asset: Asset; refresh: () => void; sender: string }) {
  const [query, search] = useState("");
  const [results, showResults] = useState<Recipient[]>([]);
  const [to, select] = useState<Recipient>();
  const [amount, change] = useState("");
  const [reason, explain] = useState("");
  const [file, attach] = useState<File>();
  // One ID for the photo and the transfer, replaced together with the photo.
  const id = useRef(crypto.randomUUID() as string);
  const uploaded = useRef(false);
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  const [receipt, confirmReceipt] = useState("");
  const key = ["jawl-transfer", C, sender, asset.id].join(":");
  // Results appear while typing. The server counts every search against a limit, so a
  // short pause comes first, and a longer text narrows a complete answer here.
  const last = useRef<{ words: string; found: Recipient[] }>(undefined);
  const words = query.trim().toLowerCase();
  useEffect(() => {
    if (to || words.length < 3 || words.length > 40) return;
    const answer = last.current;
    if (
      answer &&
      (answer.words === words ||
        (words.includes(answer.words) && answer.found.length < 5))
    ) {
      const found = answer.found.filter((x) =>
        [x.username, x.display_name].some((name) =>
          name.toLowerCase().includes(words),
        ),
      );
      showResults(found);
      message(found.length ? "" : "noRecipient");
      return;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const response = await sb.rpc("find_recipient", {
          c: C,
          username_query: words,
        });
        if (stale) return;
        if (response.error) {
          message(
            response.error.message.includes("recipient search limit")
              ? "recipientSearchLimit"
              : "error",
          );
          return;
        }
        const found = response.data as Recipient[];
        last.current = { words, found };
        showResults(found);
        message(found.length ? "" : "noRecipient");
      } catch {
        if (!stale) message("error");
      }
    }, 500);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [words, to]);
  function choose(next?: File) {
    attach(next);
    id.current = crypto.randomUUID();
    uploaded.current = false;
  }
  async function send() {
    if (!to) return;
    working(true);
    message("");
    try {
      const value = units(amount, asset.precision);
      const words = reason.trim();
      const fingerprint = JSON.stringify([
        to.profile_id,
        String(value),
        words,
        file ? [file.size, file.lastModified] : null,
      ]);
      const pending = sessionStorage.getItem(key);
      const request = pending?.slice(0, 36);
      const prior = pending?.slice(37);
      if (pending && prior !== fingerprint) {
        message("unresolved");
        return;
      }
      if (
        value <= 0n ||
        (!pending && value > units(asset.balance, asset.precision))
      ) {
        message("invalidAmount");
        return;
      }
      if (
        !confirm(
          t("confirmTransfer") +
            "\n" +
            amount +
            " " +
            named(t, asset.symbol) +
            " → @" +
            to.username +
            (words ? "\n" + words : "") +
            (file ? "\n" + t("creditPhoto") : ""),
        )
      )
        return;
      // A stored request already has its photo in place.
      if (file && !request) {
        let stage = "photoDecode";
        try {
          await sendPhoto(
            [file, undefined],
            id.current,
            uploaded.current,
            (next) => {
              if (next === "photoVerify") uploaded.current = true;
              stage = next;
            },
          );
        } catch (error) {
          const problem = (error as Error)?.message;
          message(photoProblems[problem] ?? photoProblems[stage]);
          return;
        }
      }
      const target = request ?? id.current;
      sessionStorage.setItem(key, target + "|" + fingerprint);
      const result = await sb.rpc("transfer", {
        c: C,
        a: asset.id,
        recipient: to.profile_id,
        amt: amount,
        request_id: target,
        reason: words || null,
        with_photo: !!file,
      });
      if (result.error) {
        if (result.error.code === "P0001" && !pending)
          sessionStorage.removeItem(key);
        message(
          sessionStorage.getItem(key)
            ? "unresolved"
            : result.error.message.includes("proof unavailable")
              ? "storePhotoUsed"
              : "error",
        );
        return;
      }
      sessionStorage.removeItem(key);
      confirmReceipt(String(result.data));
      search("");
      showResults([]);
      change("");
      explain("");
      choose();
      select(undefined);
      refresh();
    } catch {
      message(sessionStorage.getItem(key) ? "unresolved" : "invalidAmount");
    } finally {
      working(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <legend>
        {asset.symbol === SAVED_NAME
          ? t("sendJawl")
          : t("transfer") + " " + named(t, asset.symbol)}
      </legend>
      <label>
        {t("recipient")}
        <input
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            select(undefined);
            showResults([]);
            message("");
            confirmReceipt("");
          }}
        />
      </label>
      {results.length > 0 && (
        <div
          className="recipient-results"
          role="group"
          aria-label={t("recipientResults")}
        >
          {results.map((person) => (
            <button
              type="button"
              key={person.profile_id}
              aria-pressed={to?.profile_id === person.profile_id}
              onClick={() => select(person)}
            >
              <bdi>{person.display_name}</bdi> · <bdi>@{person.username}</bdi>
            </button>
          ))}
        </div>
      )}
      {to && (
        <>
          <p>
            {t("recipientSelected")} · <bdi>{to.display_name}</bdi> ·{" "}
            <bdi>@{to.username}</bdi>
          </p>
          <label>
            {t("amount")}
            <input
              dir="ltr"
              inputMode="decimal"
              value={amount}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <label>
            {t("transferReason")}
            <input
              dir="auto"
              maxLength={200}
              value={reason}
              onChange={(e) => explain(e.target.value)}
            />
          </label>
          <PhotoPicker
            t={t}
            label="transferPhoto"
            file={file}
            choose={(next) => {
              choose(next);
              message("");
            }}
            refuse={() => message("photoInput")}
          />
          {!reason.trim() && !file && <p>{t("transferNeeds")}</p>}
          {busy && file && <p role="status">{t("photoSending")}</p>}
          <button
            className="primary"
            disabled={!amount || (!reason.trim() && !file)}
            onClick={send}
          >
            {t("transfer")}
          </button>
        </>
      )}
      {msg && <p role="alert">{t(msg)}</p>}
      {msg === "unresolved" && (
        <button
          onClick={() => {
            if (confirm(t("checkedHistory"))) {
              sessionStorage.removeItem(key);
              message("");
              refresh();
            }
          }}
        >
          {t("checkedHistory")}
        </button>
      )}
      {receipt && (
        <p role="status">
          {t("receipt")} #{receipt}
        </p>
      )}
    </fieldset>
  );
}

export function Wallet({ t, sender }: Screen & { sender: string }) {
  const [data, set] = useState<Summary>();
  const [error, fail] = useState(false);
  const [busy, working] = useState(false);
  const [viewing, view] = useState<string>();
  async function removePhoto(id: string) {
    if (!confirm(t("removeTransferPhoto") + " · #" + id)) return;
    working(true);
    fail(false);
    try {
      await must(sb.rpc("remove_transfer_photo", { p: id }));
      await load();
    } catch {
      fail(true);
      working(false);
    }
  }
  async function load(cursor?: string) {
    working(true);
    fail(false);
    try {
      const result: Summary = await must(
        sb.rpc("my_wallet", { c: C, before_id: cursor ?? null }),
      );
      if (!Array.isArray(result?.assets) || !Array.isArray(result.activity))
        throw Error();
      set((previous) =>
        cursor && previous
          ? { ...result, activity: [...previous.activity, ...result.activity] }
          : result,
      );
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    const refresh = () => {
      void load();
    };
    refresh();
    window.addEventListener("reports-change", refresh);
    return () => window.removeEventListener("reports-change", refresh);
  }, []);
  return (
    <section className="wallet">
      <h2>{t("wallet")}</h2>
      <button className="refresh" disabled={busy} onClick={() => load()}>
        {t("refreshWallet")}
      </button>
      {error && <p role="alert">{t("error")}</p>}
      {data && (
        <div className="split">
          {data.assets.map((asset) => (
            <section key={asset.id}>
              <div className="side">
                <h3 className="balance">
                  <bdi>
                    {asset.balance} {named(t, asset.symbol)}
                  </bdi>
                </h3>
                <p>
                  {t("earned")} ·{" "}
                  <bdi>
                    {asset.earned} {named(t, asset.symbol)}
                  </bdi>
                </p>
                {asset.symbol === SAVED_NAME && asset.eligible && (
                  <p>
                    {t("power")} · {asset.balance}
                  </p>
                )}
              </div>
              {asset.transferable && (
                <div className="stage">
                  <Send
                    t={t}
                    sender={sender}
                    asset={asset}
                    refresh={() => load()}
                  />
                </div>
              )}
            </section>
          ))}
          <div className="side">
            <p>
              {t("waiting")} ·{" "}
              <bdi>
                {data.pending} {t("pointsName")}
              </bdi>
            </p>
            {Object.entries(data.savings).map(([k, v]) => (
              <p key={k}>
                {t(k)} · <bdi dir="ltr">{v} J</bdi>
              </p>
            ))}
          </div>
          <div className="stage">
            <h3>{t("transactions")}</h3>
            {viewing && (
              <ProofViewer t={t} path={viewing} close={() => view(undefined)} />
            )}
            {data.activity.map((x) => (
              <div
                key={x.id}
                className="transaction"
                data-record={"transaction-" + x.id}
              >
                <bdi dir="ltr">#{x.id}</bdi> ·{" "}
                <bdi>{new Date(x.created_at).toLocaleDateString()}</bdi> ·{" "}
                {t(x.type === "correction" ? "rewardCorrected" : x.type)}{" "}
                <bdi>
                  <bdi dir="ltr">
                    {x.incoming ? "+" : "−"}
                    {x.amount}
                  </bdi>{" "}
                  {named(t, x.symbol)}
                </bdi>
                {x.counterparty && (
                  <>
                    {" "}
                    · <bdi>{x.counterparty[t("languageCode") as Language]}</bdi>
                  </>
                )}
                {x.reason && (
                  <p dir="auto" className="transfer-reason">
                    {x.reason}
                  </p>
                )}
                {x.photo && (
                  <div className="row">
                    <button type="button" onClick={() => view(x.photo)}>
                      {t("viewProof")}
                    </button>
                    {!x.incoming && (
                      <button
                        type="button"
                        className="danger"
                        disabled={busy}
                        onClick={() => removePhoto(x.id)}
                      >
                        {t("removeTransferPhoto")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!!data.activity.length && data.activity.length % 25 === 0 && (
              <button
                disabled={busy}
                onClick={() => load(data.activity.at(-1)?.id)}
              >
                {t("more")}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
