import { useState, useEffect } from "react";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Entry = {
  id: string;
  draft: number;
  due_at: string;
  state: "pending" | "cancelled" | "superseded" | "blocked" | "published";
};
const stateLabels = {
  pending: "schedulePending",
  cancelled: "scheduleCancelled",
  superseded: "scheduleReplaced",
  blocked: "scheduleBlocked",
  published: "published",
} as const;

export function Schedule({
  t,
  draft,
  working,
}: Screen & { draft?: number; working: (value: boolean) => void }) {
  const [entries, set] = useState<Entry[]>([]);
  const [loaded, ready] = useState(false);
  const [error, fail] = useState("");
  const [date, choose] = useState("");
  const [refresh, reload] = useState(0);
  const pending = entries.find((e) => e.state === "pending");
  const instant = new Date(date + "Z");
  const valid = instant.getTime() > Date.now();
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const items = await must(
          sb
            .from("config_schedule")
            .select("id,draft,due_at,state")
            .eq("community_id", C)
            .order("created_at", { ascending: false })
            .limit(10),
        );
        if (current) {
          set(items);
          ready(true);
        }
      } catch {
        if (current) fail("load");
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [refresh]);
  function update() {
    ready(false);
    fail("");
    reload((n) => n + 1);
  }
  async function submit() {
    if (!loaded || (!pending && (!draft || !valid))) return;
    if (
      !confirm(
        (pending ? t("cancelSchedule") : t("scheduleAction")) +
          " · v" +
          (pending?.draft ?? draft) +
          "\n" +
          (pending ? new Date(pending.due_at) : instant).toISOString(),
      )
    )
      return;
    working(true);
    try {
      await must(
        pending
          ? sb.rpc("cancel_config", { c: C, job: pending.id })
          : sb.rpc("schedule_config", {
              c: C,
              expected: draft,
              due_at: instant.toISOString(),
            }),
      );
      choose("");
      update();
    } catch (e) {
      fail(
        (e as { message?: string }).message === "publication timer unavailable"
          ? "timer"
          : "load",
      );
    } finally {
      working(false);
    }
  }
  return (
    <section className="schedule">
      <h3>{t("scheduleTitle")}</h3>
      <p>{t("scheduleHelp")}</p>
      {entries.map((row) => (
        <p key={row.id}>
          {t(stateLabels[row.state])} ·{" "}
          <bdi dir="ltr">
            v{row.draft} ·{" "}
            {new Date(row.due_at).toISOString().slice(0, 16).replace("T", " ")}{" "}
            UTC
          </bdi>
        </p>
      ))}
      {pending ? (
        <button type="button" disabled={!loaded} onClick={submit}>
          {t("cancelSchedule")}
        </button>
      ) : draft ? (
        <>
          <label>
            {t("publicationTime")}
            <input
              type="datetime-local"
              dir="ltr"
              value={date}
              onChange={(e) => choose(e.target.value)}
            />
          </label>
          <button type="button" disabled={!valid || !loaded} onClick={submit}>
            {t("scheduleAction")} · v{draft}
          </button>
        </>
      ) : (
        <p>{t("saveBeforeSchedule")}</p>
      )}
      {error && (
        <p role="alert">
          {error === "timer" ? t("timerUnavailable") : t("scheduleError")}
        </p>
      )}
      <button type="button" onClick={update}>
        {t("refreshSchedule")}
      </button>
    </section>
  );
}
