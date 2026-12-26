import type { Screen } from "../core/types";

/* Submission, photo publication and energy decisions happen separately,
   so each one that has happened shows its own date. */
export function Dates({
  t,
  steps,
}: Screen & { steps: [label: string, date?: string | null | false][] }) {
  const locale = t("languageCode") === "he" ? "he-IL" : "en-GB";
  return (
    <dl className="dates">
      {steps.map(
        ([label, date]) =>
          date && (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>
                <time dateTime={date}>
                  {new Date(date).toLocaleString(locale, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}
