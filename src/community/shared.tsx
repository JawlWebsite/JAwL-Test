import { useState } from "react";
import type { Screen } from "../core/types";

/** The parts of the Community tab, in order. Each has rules in rule_areas. */
export const areas = ["forum", "knowledge"] as const;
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
