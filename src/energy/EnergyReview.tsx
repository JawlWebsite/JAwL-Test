import { useEffect, useId, useState } from "react";
import { useEdited } from "../core/edited";
import { C, must, sb } from "../api";
import type { Screen } from "../core/types";
import { ProofViewer } from "./ProofViewer";
import { Pager } from "../core/Pager";
import { figure } from "../core/number";
import { Energy, energyText } from "../core/Energy";
import { pageOf, readPage, useReveal, waiting } from "../founder/queues";
import { AssessmentList, type Entry } from "./Assessment";

type Terms = {
  version: number;
  rate: string;
  cap: string;
  rounding: string;
  daily: string;
  weekly: string;
};
type Item = {
  currency_rates?: { rate: string; fixed: string | null } | null;
  id: string;
  photo_key: string;
  proof: string;
  description: string;
  submitted_at: string;
  details: Record<string, string | number>;
  memberships: { profiles: { display_name: string } };
};
const fields = [
  "formula",
  "measurements",
  "assumptions",
  "references",
] as const;

function Decide({
  t,
  item,
  rule,
  onSaved,
}: Screen & { item: Item; rule?: Terms; onSaved: () => void }) {
  const [busy, working] = useState(false);
  const [error, fail] = useState(false);
  const [inspected, inspect] = useState(false);
  const [view, show] = useState(false);
  const [choice, choose] = useState("approved");
  const [selected, link] = useState<string[]>([]);
  const [draft, edit] = useState<Record<string, string>>({});
  const [why, reason] = useState("");
  const member = item.memberships.profiles.display_name;
  const approve = choice === "approved";
  const label = t(
    approve
      ? "approveEnergy"
      : choice === "rejected"
        ? "energyRejected"
        : "energyUndetermined",
  );
  const hintId = useId();
  const validEnergy =
    !!draft.joules?.trim() &&
    Number.isFinite(Number(draft.joules)) &&
    Number(draft.joules) >= 0 &&
    Number(draft.joules) <= 1e18;
  const missing =
    approve && !rule
      ? "needTerms"
      : approve && !inspected
        ? "inspectForEnergy"
        : approve && !validEnergy
          ? "needEnergy"
          : approve && !fields.every((k) => draft[k]?.trim())
            ? "needCalculation"
            : !why.trim()
              ? "needReason"
              : "";
  async function decide() {
    if (missing || busy) return;
    working(true);
    fail(false);
    try {
      const expected = approve ? rule!.version : null;
      const energy = approve ? draft.joules : null;
      const boundary = approve ? (draft.boundary ?? "electricity") : null;
      const calculation = approve
        ? Object.fromEntries(fields.map((k) => [k, draft[k].trim()]))
        : null;
      const expected_points = approve
        ? await must(
            sb.rpc("discovery_quote", { event_id: item.id, energy, expected }),
          )
        : null;
      if (
        approve &&
        (typeof expected_points !== "string" ||
          !/^\d+(\.\d+)?$/.test(expected_points))
      )
        throw Error();
      if (
        !confirm(
          [
            member,
            label,
            ...(approve
              ? [
                  energyText(t, energy!) +
                    " · " +
                    figure(expected_points) +
                    " " +
                    t("pointsName") +
                    " · v" +
                    expected,
                ]
              : []),
            t("finalEnergy"),
          ].join("\n"),
        )
      )
        return;
      await must(
        sb.rpc("decide_energy", {
          event_id: item.id,
          decision: choice,
          why: why.trim(),
          sources: selected,
          calculation,
          boundary,
          energy,
          expected,
          expected_points,
        }),
      );
      onSaved();
      window.dispatchEvent(new Event("reports-change"));
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  function toggle(row: Entry) {
    link(
      selected.includes(row.id)
        ? selected.filter((id) => id !== row.id)
        : [...selected, row.id],
    );
  }
  return (
    <article id={"energy-" + item.id} className="card">
      <h3>
        {member} · {new Date(item.submitted_at).toLocaleDateString()}
      </h3>
      <p dir="auto">{item.description}</p>
      {Object.entries(item.details).map(([k, v]) => (
        <p key={k}>
          {t("detail_" + k)} · <bdi>{v}</bdi>
        </p>
      ))}
      <button onClick={() => show(true)}>{t("viewProof")}</button>
      {view && (
        <ProofViewer
          path={item.proof}
          t={t}
          close={() => show(false)}
          loaded={() => inspect(true)}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void decide();
        }}
      >
        <fieldset disabled={busy}>
          <p>{t("sourceChoice")}</p>
          <AssessmentList
            t={t}
            photo={item.photo_key}
            selection={{
              selected,
              toggle,
              copy: (row) => {
                if (
                  Object.keys(draft).length &&
                  !confirm(t("replaceCalculation"))
                )
                  return;
                if (!selected.includes(row.id)) toggle(row);
                edit({ ...row.evidence, joules: String(row.joules) });
              },
            }}
          />
          <p>
            {t("selectedEstimates")} · {selected.length}
          </p>
          <label>
            {t("energyOutcome")}
            <select value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="approved">{t("approveEnergy")}</option>
              <option value="rejected">{t("energyRejected")}</option>
              <option value="undetermined">{t("energyUndetermined")}</option>
            </select>
          </label>
          {approve && (
            <>
              {!rule ? (
                <p>{t("needTerms")}</p>
              ) : (
                <p>
                  {t("rewardTerms")} · v{rule.version} ·{" "}
                  {item.currency_rates &&
                    (item.currency_rates.fixed
                      ? t("rewardFixed") + " · " + item.currency_rates.fixed
                      : item.currency_rates.rate +
                        " J / " +
                        t("pointsName") +
                        " · " +
                        t("cap") +
                        " " +
                        rule.cap)}
                </p>
              )}
              <label>
                {t("boundary")}
                <select
                  value={draft.boundary ?? "electricity"}
                  onChange={(e) => edit({ ...draft, boundary: e.target.value })}
                >
                  {["electricity", "transport", "thermal"].map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("finalJoules")}
                <input
                  type="number"
                  min="0"
                  max="1000000000000000000"
                  step="any"
                  required
                  value={draft.joules ?? ""}
                  onChange={(e) => edit({ ...draft, joules: e.target.value })}
                />
              </label>
              {draft.joules?.trim() && (
                <p>
                  <Energy t={t} joules={draft.joules} />
                </p>
              )}
              {fields.map((k) => (
                <label key={k}>
                  {t("assessment_" + k)}
                  <textarea
                    dir="auto"
                    value={draft[k] ?? ""}
                    required
                    maxLength={2000}
                    onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
            </>
          )}
          <label>
            {t("photoReason")}
            <textarea
              dir="auto"
              required
              maxLength={1000}
              value={why}
              onChange={(e) => reason(e.target.value)}
            />
          </label>
          {missing && (
            <div id={hintId}>
              {missing === "inspectForEnergy" ? (
                <button type="button" onClick={() => show(true)}>
                  {t(missing)}
                </button>
              ) : (
                <p>{t(missing)}</p>
              )}
            </div>
          )}
          <button
            disabled={!!missing}
            aria-describedby={missing ? hintId : undefined}
          >
            {t("confirmEnergy")}
          </button>
          {busy && <p role="status">{t("savingDecision")}</p>}
        </fieldset>
      </form>
      {error && <p role="alert">{t("decisionFailed")}</p>}
    </article>
  );
}

const queueSize = 10;
export function EnergyReview({ t }: Screen) {
  const [rule, set] = useState<Terms>();
  const { edited, reset, onChange } = useEdited(rule?.version ?? 0);
  const [rows, list] = useState<Item[]>([]);
  const [busy, working] = useState(false);
  const [failed, fail] = useState(false);
  const [open, expand] = useState(false);
  const [version, reload] = useState(0);
  const [receipt, setReceipt] = useState("");
  const [archive, history] = useState(false);
  const [page, go] = useState(0);
  const [total, count] = useState(0);
  const panel = useReveal("energy-", async (id) => {
    const found = await pageOf(waiting.energy, id, queueSize);
    if (found === undefined) return;
    history(false);
    go(found);
  });
  useEffect(() => {
    if (!open) return;
    let generation = 0;
    const load = async () => {
      const current = ++generation;
      try {
        const terms = await must(
          sb
            .from("discovery_rewards")
            .select(
              "version,rate::text,cap::text,daily::text,weekly::text,rounding",
            )
            .eq("community_id", C)
            .order("version", { ascending: false })
            .limit(1),
        );
        const columns =
          "id,photo_key,proof,description,submitted_at,details,currency_rates(rate::text,fixed::text),memberships(profiles(display_name))";
        const items = await readPage<Item>(
          (archive ? waiting.decided : waiting.energy)(columns),
          page * queueSize,
          queueSize,
        );
        if (current !== generation) return;
        set(terms[0]);
        if (!items.rows.length && page) return go(0);
        list(items.rows);
        count(items.total);
        fail(false);
      } catch {
        if (current === generation) {
          list([]);
          fail(true);
        }
      }
    };
    load();
    window.addEventListener("reports-change", load);
    return () => {
      generation++;
      window.removeEventListener("reports-change", load);
    };
  }, [open, version, page, archive]);
  return (
    <details
      ref={panel}
      className="energyReview"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>{t("reviewEnergy")}</summary>
      <label>
        <input
          type="checkbox"
          checked={archive}
          onChange={(e) => {
            list([]);
            go(0);
            history(e.target.checked);
          }}
        />
        {t("moderationArchive")}
      </label>
      <button onClick={() => reload((v) => v + 1)}>
        {t("refreshNotices")}
      </button>
      {failed && <p role="alert">{t("decisionFailed")}</p>}
      <details>
        <summary>
          {t("rewardTerms")} · v{rule?.version ?? 0}
        </summary>
        <p>{t("discoveryWindows")}</p>
        <form
          key={rule?.version ?? 0}
          onChange={onChange}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !confirm(t("confirmPublish"))) return;
            const data = new FormData(e.currentTarget);
            working(true);
            try {
              await must(
                sb.rpc("set_discovery_rewards", {
                  rate: "1000", // Compatibility field only. Conversion is pinned at submission.
                  c: C,
                  expected: rule?.version ?? 0,
                  ...Object.fromEntries(data),
                }),
              );
              reset();
              reload((v) => v + 1);
            } catch {
              fail(true);
            } finally {
              working(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            {(["cap", "daily", "weekly"] as const).map((k) => (
              <label key={k}>
                {t(k === "daily" || k === "weekly" ? k + "Cap" : k)}
                <input
                  name={k}
                  type="number"
                  min="0.001"
                  max="1000000000000"
                  step="0.001"
                  required
                  defaultValue={rule?.[k] ?? ""}
                />
              </label>
            ))}
            <label>
              {t("rounding")}
              <select
                name="rounding"
                defaultValue={rule?.rounding ?? "nearest"}
              >
                <option value="nearest">{t("nearestPoint")}</option>
                <option value="down">{t("floorPoint")}</option>
              </select>
            </label>
            <button disabled={!edited}>{t("saveTerms")}</button>
          </fieldset>
        </form>
      </details>
      {receipt && (
        <p role="status">
          {t("decisionSaved")} · <bdi>{receipt}</bdi>
        </p>
      )}
      {open &&
        rows.map((item) =>
          archive ? (
            <article key={item.id}>
              <p dir="auto">{item.description}</p>
              <AssessmentList staff t={t} photo={item.photo_key} />
            </article>
          ) : (
            <Decide
              key={item.id}
              t={t}
              item={item}
              rule={rule}
              onSaved={() => setReceipt(item.description)}
            />
          ),
        )}
      {!failed && (
        <Pager
          t={t}
          page={page}
          size={queueSize}
          shown={rows.length}
          total={total}
          go={go}
          oldestFirst
        />
      )}
    </details>
  );
}
