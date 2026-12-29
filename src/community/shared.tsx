import { useState, type ReactNode } from "react";
import type { Copy, Language, Screen } from "../core/types";

/** The parts of the Community tab, in order. Each has rules in rule_areas. */
export const areas = ["forum", "knowledge", "reuse"] as const;
export type Area = (typeof areas)[number];
/** A record of another screen that a new discussion is about. */
export type About = {
  area: "proposal" | Exclude<Area, "forum">;
  id: string;
  title: string;
};
/** What to show in a part: one record, a new discussion, or the list. */
export type Target = { id?: string; about?: About };
export type Visit = (area: Area, target: Target) => void;
export type ProposalSeed = {
  source?: string;
  title: string;
  category: string;
  description: string;
  /** Tells apart two requests with the same text. */
  at?: number;
};
/** What every part of the tab receives. */
export type PartProps = Screen & {
  admin: boolean;
  target: Target;
  visit: Visit;
  /** Absent when the votes tab is hidden. */
  propose?: (seed: ProposalSeed) => void;
  proposal?: (id: string) => void;
};
export type Run = (work: () => Promise<unknown>) => Promise<boolean>;

export function When({ t, at }: Screen & { at: string }) {
  return (
    <time dateTime={at}>
      {new Date(at).toLocaleString(
        t("languageCode") === "he" ? "he-IL" : "en-GB",
        { dateStyle: "medium", timeStyle: "short" },
      )}
    </time>
  );
}

/** One request at a time, then a reload and a message. */
export function useRun(
  load: () => Promise<void>,
  problems: Record<string, string>,
) {
  const [busy, working] = useState(false);
  const [message, say] = useState("");
  const [failed, fail] = useState("");
  const done = (text = "forumDone") => {
    say(text);
    window.dispatchEvent(new Event("reports-change"));
    window.dispatchEvent(new Event("forum-change"));
  };
  const run: Run = async (work) => {
    if (busy) return false;
    working(true);
    fail("");
    say("");
    try {
      const result = await work();
      await load();
      done(result === "pending" ? "forumPendingNote" : undefined);
      return true;
    } catch (e) {
      fail(problems[(e as Error)?.message] ?? "error");
      return false;
    } finally {
      working(false);
    }
  };
  return { busy, working, message, failed, fail, done, run };
}

/** The heading of a text written in one field: its first line, up to 120 characters. */
export function heading(text: string) {
  const line = text.trim().split("\n")[0].trim();
  if (line.length <= 120) return line;
  const cut = line.slice(0, 119);
  const space = cut.lastIndexOf(" ");
  return cut.slice(0, space > 60 ? space : 119) + "…";
}
/** The text without a first line that the heading already shows. */
export const below = (title: string | undefined, text: string) =>
  title && (text === title || text.startsWith(title + "\n"))
    ? text.slice(title.length).trim()
    : text;

/** Choices most people skip. A field that needs attention opens them. */
export function More({ t, children }: Screen & { children: ReactNode }) {
  return (
    <details
      className="more-options"
      onInvalidCapture={(e) => (e.currentTarget.open = true)}
    >
      <summary>{t("moreOptions")}</summary>
      {children}
    </details>
  );
}

const same = (a?: Copy, b?: Copy) => a?.he === b?.he && a?.en === b?.en;
/** A choice from the Founder's list. An item keeps a name removed since. */
export function Names({
  t,
  label,
  names,
  value,
  change,
}: Screen & {
  label: string;
  names: Copy[];
  value: Copy;
  change: (value: Copy) => void;
}) {
  const lang = t("languageCode") as Language;
  const choices = names.some((x) => same(x, value)) ? names : [value, ...names];
  return (
    <label>
      {t(label)}
      <select
        value={choices.findIndex((x) => same(x, value))}
        onChange={(e) => change(choices[Number(e.target.value)])}
      >
        {choices.map((x, i) => (
          <option key={i} value={i}>
            {x[lang]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Search words and one of the Founder's categories. */
export function Finder({
  t,
  categories,
  filter,
  choose,
  search,
}: Screen & {
  categories: Copy[];
  filter?: Copy;
  choose: (value?: Copy) => void;
  search: (words: string) => void;
}) {
  const lang = t("languageCode") as Language;
  const [typed, type] = useState("");
  return (
    <details className="finder">
      <summary>{t("librarySearch")}</summary>
      <form
        className="row"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          search(typed.trim());
        }}
      >
        <label>
          {t("librarySearch")}
          <input
            type="search"
            dir="auto"
            maxLength={100}
            value={typed}
            onChange={(e) => {
              type(e.target.value);
              if (!e.target.value) search("");
            }}
          />
        </label>
        <label>
          {t("category")}
          <select
            value={filter ? JSON.stringify(filter) : ""}
            onChange={(e) =>
              choose(e.target.value ? JSON.parse(e.target.value) : undefined)
            }
          >
            <option value="">{t("allCategories")}</option>
            {categories.map((x) => (
              <option key={JSON.stringify(x)} value={JSON.stringify(x)}>
                {x[lang]}
              </option>
            ))}
          </select>
        </label>
        <button>{t("librarySearch")}</button>
      </form>
    </details>
  );
}
