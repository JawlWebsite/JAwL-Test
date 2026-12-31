import { useEffect, useRef, type ReactNode } from "react";
import type { Screen } from "../core/types";

/** Over the logo in the header on every tab. It shows the notices and the way out. */
export function LogoMenu({
  t,
  unread = 0,
  shown,
  show,
  notices,
  children,
}: Screen & {
  unread?: number;
  shown: boolean;
  show: (shown: boolean) => void;
  /** Receives the place where the list of notices is drawn. */
  notices: (place: HTMLElement | null) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!shown) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) show(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      show(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [shown]);
  return (
    <div className="logo-menu" ref={box}>
      <button
        ref={button}
        type="button"
        className="logo-button"
        aria-label={t("logoMenu") + " · " + t("unread") + ": " + unread}
        title={t("logoMenu")}
        aria-expanded={shown}
        onClick={() => show(!shown)}
      >
        {unread > 0 && (
          <span className="unread-count">{unread > 99 ? "99+" : unread}</span>
        )}
      </button>
      <div className="logo-panel" hidden={!shown}>
        <div ref={notices} />
        {children}
      </div>
    </div>
  );
}
