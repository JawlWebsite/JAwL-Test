import { useState } from "react";
import type { Screen } from "../core/types";

/** One switch shows or hides every password field of the same form. */
export function usePasswordDisplay({ t }: Screen) {
  const [shown, show] = useState(false);
  return {
    type: shown ? "text" : "password",
    hide: () => show(false),
    toggle: (
      <label className="show-password">
        <input
          type="checkbox"
          checked={shown}
          onChange={(e) => show(e.target.checked)}
        />{" "}
        {t("showPassword")}
      </label>
    ),
  };
}
