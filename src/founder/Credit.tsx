import { useState } from "react";
import { C, must, sb } from "../api";
import { figure } from "../core/number";
import { acceptsPhoto, sendPhoto } from "../core/photo";
import type { Language, Screen } from "../core/types";
import type { Answers } from "../energy/Questions";

export type Person = { id: string; name: string; username: string };
type Props = Screen & {
  people: Person[];
  action: string;
  name: string;
  version: number;
  inputs: Answers;
  quote: { joules: string; points: string };
  again: () => void;
};

const reasons: Record<string, string> = {
  "similar report exists": "creditSimilar",
  "daily reward limit": "creditDaily",
  "weekly reward limit": "creditWeekly",
  "nothing to credit": "creditZero",
  "not an active member of this community": "creditInactive",
  "founder with MFA required": "creditMfa",
  "confirm exact reward": "quoteVersion",
  "definition changed": "quoteVersion",
  photoInput: "photoInput",
  photoDecode: "photoDecode",
  photoTooLarge: "photoTooLarge",
};

/** The Founder records the estimated action for a member. See 0062_founder_credit.sql. */
export function Credit({
  t,
  people,
  action,
  name,
  version,
  inputs,
  quote,
  again,
}: Props) {
  const lang = t("languageCode") as Language;
  const [member, choose] = useState("");
  const [description, describe] = useState("");
  const [file, select] = useState<File>();
  const [asked, confirmAsked] = useState(false);
  // Kept after a failure, so a repeated request is recognised and pays once.
  const [request, renew] = useState(() => crypto.randomUUID());
  const [uploaded, sent] = useState(false);
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  const person = people.find((x) => x.id === member);
  const missing = !person
    ? "creditChoose"
    : !description.trim()
      ? "descriptionRequired"
      : !asked
        ? "creditAskFirst"
        : "";
  // Another member or another story is another request.
  function changed() {
    message("");
    renew(crypto.randomUUID());
    sent(false);
  }
  async function submit() {
    if (!person || missing || busy) return;
    const summary = [
      person.name + " · \u200e@" + person.username,
      name,
      figure(quote.points) + " " + t("pointsName"),
      file ? t("creditPhoto") + " · " + t("membersOnly") : t("withoutPhoto"),
    ];
    if (!confirm(summary.join("\n"))) return;
    working(true);
    message("");
    let stage = "error";
    try {
      if (file)
        await sendPhoto([file, undefined], request, uploaded, (next) => {
          if (next === "photoVerify") sent(true);
          stage = next;
        });
      stage = "error";
      await must(
        sb.rpc("credit_action", {
          c: C,
          p: person.id,
          a: action,
          v: version,
          inputs,
          description: description.trim(),
          request_id: request,
          asked,
          with_photo: !!file,
          expected_points: quote.points,
        }),
      );
      message("creditDone");
      window.dispatchEvent(new Event("reports-change"));
    } catch (e) {
      message(reasons[(e as { message?: string })?.message ?? ""] ?? stage);
    } finally {
      working(false);
    }
  }
  if (msg === "creditDone")
    return (
      <>
        <p role="status">
          {t("creditDone")} · <bdi>{person?.name}</bdi> ·{" "}
          <bdi>
            {figure(quote.points)} {t("pointsName")}
          </bdi>
        </p>
        <button onClick={again}>{t("creditAnother")}</button>
      </>
    );
  return (
    <fieldset disabled={busy}>
      <legend>{t("creditLegend")}</legend>
      <label>
        {t("creditMember")}
        <select
          value={member}
          onChange={(e) => {
            choose(e.target.value);
            // The question was put to one person.
            confirmAsked(false);
            changed();
          }}
        >
          <option value="">{t("creditChoose")}</option>
          {[...people]
            .sort((a, b) => a.name.localeCompare(b.name, lang))
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {"\u200e@" + x.username}
              </option>
            ))}
        </select>
      </label>
      <label>
        {t("creditStory")}
        <textarea
          value={description}
          maxLength={1000}
          onChange={(e) => {
            describe(e.target.value);
            changed();
          }}
        />
      </label>
      <label>
        {t("creditProof")}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            const usable = !chosen || acceptsPhoto(chosen);
            if (!usable) e.target.value = "";
            select(usable ? chosen : undefined);
            changed();
            if (!usable) message("photoInput");
          }}
        />
        <small>{t("membersOnly")}</small>
      </label>
      <label>
        <input
          type="checkbox"
          checked={asked}
          onChange={(e) => confirmAsked(e.target.checked)}
        />
        {t("creditAsked")}
      </label>
      {missing && <p>{t(missing)}</p>}
      <button className="primary" disabled={!!missing} onClick={submit}>
        {t("creditSubmit")} · <bdi>{figure(quote.points)}</bdi>
      </button>
      {msg && <p role="alert">{t(msg)}</p>}
    </fieldset>
  );
}
