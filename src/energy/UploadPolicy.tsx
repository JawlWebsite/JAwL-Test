import { useState } from "react";
import { useEdited } from "../core/edited";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";

type Limit = { version: number; daily: number };
export function UploadPolicy({ t }: Screen) {
  const [limit, set] = useState<Limit>();
  const [busy, working] = useState(false);
  const [error, fail] = useState(false);
  const { edited, reset, onChange } = useEdited(limit?.version);
  async function update(daily?: number) {
    if (busy) return;
    working(true);
    fail(false);
    try {
      if (daily !== undefined && limit) {
        const version = await must(
          sb.rpc("set_upload_limit", { c: C, expected: limit.version, daily }),
        );
        set({ version, daily });
        reset();
      } else {
        const rows = await must(
          sb
            .from("upload_limits")
            .select("version,daily")
            .eq("community_id", C)
            .order("version", { ascending: false })
            .limit(1),
        );
        set(rows[0] ?? { version: 0, daily: 50 });
      }
    } catch {
      fail(true);
      set(undefined);
    } finally {
      working(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) void update();
      }}
    >
      <summary>
        {t("uploadPolicy")} {limit && "· v" + limit.version}
      </summary>
      <p>{t("uploadHint")}</p>
      {limit && (
        <form
          key={limit.version}
          onChange={onChange}
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm(t("confirmPublish")))
              void update(Number(new FormData(e.currentTarget).get("daily")));
          }}
        >
          <fieldset disabled={busy}>
            <label>
              {t("uploadDaily")}
              <input
                type="number"
                name="daily"
                required
                min={1}
                max={1000}
                defaultValue={limit.daily}
              />
            </label>
            <button disabled={!edited}>{t("saveUpload")}</button>
          </fieldset>
        </form>
      )}
      {error && (
        <p role="alert">
          {t("error")}{" "}
          <button onClick={() => update()}>{t("refreshNotices")}</button>
        </p>
      )}
    </details>
  );
}
