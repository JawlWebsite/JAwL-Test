import { useEffect, useRef, useState } from "react";
import type { Copy, Language, Screen } from "../core/types";
import { sb, must, C } from "../api";
import { SAVED_NAME, named } from "../core/name";
import { PhotoPicker, sendPhoto } from "../core/photo";
import { ProofViewer } from "../energy/ProofViewer";
import { Energy } from "../core/Energy";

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
  amount: string;
} & Note;
/** What came with a transfer. Nothing here for a reward. */
type Note = {
  transfer?: string;
  counterparty?: Copy;
  reason?: string;
  photo?: string;
  /** The actions these were earned by. A discovery has no name of its own. */
  sources?: { name?: Copy; discovery?: boolean; amount: string }[];
  /** Present for the sender of a shared photo. */
  spiral?: "waiting" | "shown" | "declined";
  /** The caller paid for another member. */
  paidFor?: boolean;
};
type Pledge = {
  id: string;
  symbol: string;
  created_at: string;
  incoming: boolean;
  amount: string;
  /** Paid here means that another member paid. */
  state: "open" | "paid";
} & Note;
type Summary = {
  assets: Asset[];
  savings: Record<string, string>;
  pending: string;
  activity: Transaction[];
  promises?: Pledge[];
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
  const [shared, share] = useState(true);
  const [promised, promise] = useState(false);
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
  // More than the balance is a promise, paid when the balance allows it.
  let conditional = false;
  try {
    conditional =
      units(amount, asset.precision) > units(asset.balance, asset.precision);
  } catch {
    // Not a number yet.
  }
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
        file ? [file.size, file.lastModified, shared] : null,
      ]);
      const pending = sessionStorage.getItem(key);
      const request = pending?.slice(0, 36);
      const prior = pending?.slice(37);
      if (pending && prior !== fingerprint) {
        message("unresolved");
        return;
      }
      if (value <= 0n) {
        message("invalidAmount");
        return;
      }
      if (
        !confirm(
          t(conditional ? "confirmPledge" : "confirmTransfer") +
            "\n" +
            amount +
            " " +
            named(t, asset.symbol) +
            " → @" +
            to.username +
            (words ? "\n" + words : "") +
            (file
              ? "\n" + t("creditPhoto") + (shared ? " · " + t("spiral") : "")
              : ""),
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
        share: !!file && shared,
        conditional,
      });
      if (result.error) {
        if (result.error.code === "P0001" && !pending)
          sessionStorage.removeItem(key);
        message(
          sessionStorage.getItem(key)
            ? "unresolved"
            : result.error.message.includes("proof unavailable")
              ? "storePhotoUsed"
              : result.error.message.includes("open transfer limit")
                ? "pledgeLimit"
                : "error",
        );
        return;
      }
      sessionStorage.removeItem(key);
      // No receipt yet: the transfer waits for a balance.
      promise(result.data === null);
      confirmReceipt(result.data === null ? "" : String(result.data));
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
            promise(false);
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
          {file && (
            <label>
              <input
                type="checkbox"
                checked={shared}
                onChange={(e) => share(e.target.checked)}
              />{" "}
              {t("transferShare")}
            </label>
          )}
          {!reason.trim() && !file && <p>{t("transferNeeds")}</p>}
          {conditional && <p>{t("pledgeExplain")}</p>}
          {busy && file && <p role="status">{t("photoSending")}</p>}
          <button
            className="primary"
            disabled={!amount || (!reason.trim() && !file)}
            onClick={send}
          >
            {t(conditional ? "pledge" : "transfer")}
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
      {promised && <p role="status">{t("pledgeDone")}</p>}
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
  /** One change of a transfer, after the member confirmed it. */
  async function act(question: string, name: string, id: string) {
    if (!confirm(question)) return;
    working(true);
    fail(false);
    try {
      await must(sb.rpc(name, { p: id }));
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
  const lang = t("languageCode") as Language;
  /** The other side, the reason and the photo of one transfer. */
  const details = (x: Note & { incoming: boolean }) => (
    <>
      {x.counterparty && (
        <>
          {" "}
          · <bdi>{x.counterparty[lang]}</bdi>
        </>
      )}
      {x.paidFor && " · " + t("paidForMember")}
      {!!x.sources?.length && (
        <p className="transfer-reason">
          {t("transferSource")}{" "}
          {x.sources.map((s, i) => (
            <span key={i}>
              {i > 0 && ", "}
              <bdi>{s.name?.[lang] ?? t("discovery")}</bdi>
              {x.sources!.length > 1 && (
                <>
                  {" "}
                  (<bdi>{s.amount}</bdi>)
                </>
              )}
            </span>
          ))}
        </p>
      )}
      {x.reason && (
        <p dir="auto" className="transfer-reason">
          {x.reason}
        </p>
      )}
      {x.photo && x.spiral && (
        <p className="transfer-reason">{t("spiral-" + x.spiral)}</p>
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
              onClick={() =>
                act(
                  t("removeTransferPhoto"),
                  "remove_transfer_photo",
                  x.transfer!,
                )
              }
            >
              {t("removeTransferPhoto")}
            </button>
          )}
        </div>
      )}
    </>
  );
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
                {t(k)} · <Energy t={t} joules={v} />
              </p>
            ))}
          </div>
          <div className="stage">
            {!!data.promises?.length && (
              <>
                <h3>{t("pledges")}</h3>
                {data.promises.map((x) => (
                  <div key={x.id} className="transaction">
                    <bdi>{new Date(x.created_at).toLocaleDateString()}</bdi> ·{" "}
                    {t(x.state === "paid" ? "pledgePaidByOther" : "pledge")}{" "}
                    <bdi>
                      <bdi dir="ltr">
                        {x.incoming ? "+" : "−"}
                        {x.amount}
                      </bdi>{" "}
                      {named(t, x.symbol)}
                    </bdi>
                    {details(x)}
                    {x.state === "open" && !x.incoming && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          act(t("cancelPledge"), "cancel_pledge", x.id)
                        }
                      >
                        {t("cancelPledge")}
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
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
                {details(x)}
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
