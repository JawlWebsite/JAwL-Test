import { useState } from "react";
import { C, must, sb } from "../api";
import type { Language, Screen } from "../core/types";
import { catalog, type Action } from "../energy/Designer";
import { unlimited } from "../energy/RewardLimits";
import {
  latest,
  permissions,
  type Grant,
  type Permission,
} from "../energy/trust";

/** What the server may decide for one member. Kept per member, off by default. */
export function Trust({
  t,
  profile,
  grants,
  done,
}: Screen & { profile: string; grants: Grant[]; done: () => Promise<void> }) {
  const now = latest(grants, profile);
  const given = now?.permissions ?? [];
  // Unedited, it follows what is stored, also when that arrives or changes later.
  const [edited, edit] = useState<Permission[]>();
  const draft = edited ?? given;
  const [busy, working] = useState(false);
  const [msg, message] = useState("");
  // Read at each opening, because limits change in another part of this screen.
  const [actions, list] = useState<Action[]>([]);
  const open = actions.filter((x) => unlimited(x.definition));
  const changed =
    draft.length !== given.length || draft.some((k) => !given.includes(k));
  const label = (list: Permission[]) =>
    permissions
      .filter(({ key }) => list.includes(key))
      .map((x) => t(x.label))
      .join(" · ") || t("trustNone");
  async function save() {
    if (!confirm(label(draft))) return;
    working(true);
    message("");
    try {
      await must(
        sb.rpc("set_trust", {
          c: C,
          p: profile,
          expected: now?.version ?? 0,
          allowed: draft,
        }),
      );
      edit(undefined);
      message("trustSaved");
    } catch {
      message("error");
    }
    // Also after a failure, when the permissions may have changed elsewhere.
    await done().catch(() => message("error"));
    working(false);
  }
  return (
    <details
      className="trust"
      onToggle={(e) => {
        if (e.currentTarget.open)
          catalog(true)
            .then(list)
            .catch(() => message("error"));
      }}
    >
      <summary>
        {t("trust")} · {given.length || t("trustNone")}
      </summary>
      <fieldset disabled={busy}>
        <legend>{t("trustLegend")}</legend>
        {permissions.map((x) => (
          <label key={x.key}>
            <input
              type="checkbox"
              checked={draft.includes(x.key)}
              onChange={(e) =>
                edit(
                  e.target.checked
                    ? [...draft, x.key]
                    : draft.filter((k) => k !== x.key),
                )
              }
            />
            <span>
              {t(x.label)}
              <small>{t(x.help)}</small>
            </span>
          </label>
        ))}
        {draft.includes("approve") && !!open.length && (
          <p>
            {t("trustUnlimited")}{" "}
            {open
              .map((x) => x.definition.name[t("languageCode") as Language])
              .join(" · ")}
          </p>
        )}
        <button className="primary" disabled={!changed} onClick={save}>
          {t("saveTrust")}
        </button>
      </fieldset>
      <p role="status">{msg && t(msg)}</p>
      {grants
        .filter((grant) => grant.profile_id === profile)
        .map((grant) => (
          <p key={grant.version}>
            {new Date(grant.created_at).toLocaleDateString()} ·{" "}
            {label(grant.permissions)}
          </p>
        ))}
    </details>
  );
}
