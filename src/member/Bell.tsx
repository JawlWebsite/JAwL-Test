import { openRecord } from "../core/records";
import type { Screen } from "../core/types";

/** In the header on every tab. It opens the list of notices further down the page. */
export function Bell({ t, unread = 0 }: Screen & { unread?: number }) {
  return (
    <button
      type="button"
      className="bell"
      aria-label={t("unread") + ": " + unread}
      title={t("notifications")}
      onClick={() => openRecord(".notices")}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path
          d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15L6 17ZM10 21h4M12 5V3"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {unread > 0 && (
        <span className="bell-count">{unread > 99 ? "99+" : unread}</span>
      )}
    </button>
  );
}
