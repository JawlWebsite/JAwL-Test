import type { CSSProperties } from "react";
import { openRecord } from "../core/records";
import { useEffect, useState } from "react";
import type { Screen } from "../core/types";
import type { ProposalSeed, Visit } from "../community/shared";
import { C, sb, must } from "../api";

type Rule = {
  version: number;
  model: string;
  days: number;
  quorum: number;
  threshold: number;
  changes: boolean;
};
type Proposal = {
  id: string;
  title: string;
  category: string;
  description: string;
  rationale: string;
  state: string;
  author: string;
  reason: string;
  deadline: string;
  passed: boolean;
  implementation: string;
  implementation_note: string;
  voting_policies: Rule;
};
type Tally = {
  mine: number;
  yes: number;
  no: number;
  total: number;
  support: number;
  participation: number;
  participants: number;
  choice: boolean | null;
};
type Panel = Screen & {
  admin: boolean;
  /** Absent when the community tab is hidden. */
  discuss?: Visit;
};
type Change = { area: string; version: number; decision: string };
type Run = (
  op: string,
  input: Record<string, unknown>,
  done?: () => void,
) => Promise<void>;

function Policy({ t, rule, run }: Screen & { rule: Rule; run: Run }) {
  const [draft, edit] = useState(rule);
  const { version, model, days, quorum, threshold, changes } = draft;
  const valid =
    Number.isInteger(days) &&
    days >= 1 &&
    days <= 365 &&
    quorum >= 0 &&
    quorum <= 100 &&
    threshold >= 0 &&
    threshold < 100;
  // Publishing the same rules again would only add an identical version.
  const unchanged = (
    ["model", "days", "quorum", "threshold", "changes"] as const
  ).every((k) => draft[k] === rule[k]);
  return (
    <details>
      <summary>
        {t("votingPolicy")} · v{rule.version}
      </summary>
      <p>{t("futureOnly")}</p>
      <select
        aria-label={t("model")}
        value={draft.model}
        onChange={(e) => edit({ ...draft, model: e.target.value })}
      >
        {["linear", "earned", "equal", "sqrt"].map((m) => (
          <option key={m} value={m}>
            {t(m)}
          </option>
        ))}
      </select>
      {["equal", "sqrt"].includes(draft.model) && <p>{t("manualWarning")}</p>}
      {(["days", "quorum", "threshold"] as const).map((k) => (
        <label key={k}>
          {t(k)}
          <input
            type="number"
            min={k === "days" ? 1 : 0}
            max={k === "days" ? 365 : 100}
            step={k === "days" ? 1 : "any"}
            required
            value={Number.isFinite(draft[k]) ? draft[k] : ""}
            onChange={(e) => edit({ ...draft, [k]: e.target.valueAsNumber })}
          />
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={draft.changes}
          onChange={() => edit({ ...draft, changes: !draft.changes })}
        />
        {t("allowChange")}
      </label>
      {valid ? (
        <p>
          {t("threshold")} <bdi dir="ltr">&gt; {threshold}%</bdi> ·{" "}
          {t("quorum")} <bdi dir="ltr">≥ {quorum}%</bdi>
        </p>
      ) : (
        <p role="alert">{t("policyBounds")}</p>
      )}
      <button
        className="primary"
        disabled={!valid || unchanged}
        onClick={() => {
          if (valid && !unchanged && confirm(t("confirmPublish")))
            run("set_voting_policy", {
              c: C,
              expected: version,
              model,
              days,
              quorum,
              threshold,
              changes,
            });
        }}
      >
        {t("publish")}
      </button>
    </details>
  );
}

function Editor({
  t,
  run,
  item,
  seed,
}: Screen & { run: Run; item?: Proposal; seed?: ProposalSeed }) {
  const blank = () => ({
    proposal_id: crypto.randomUUID() as string,
    title: seed?.title ?? "",
    category: seed?.category ?? "",
    description: seed?.description ?? "",
    rationale: "",
  });
  const [source, link] = useState(seed?.source);
  const [draft, edit] = useState(() =>
    item
      ? {
          proposal_id: item.id,
          title: item.title,
          category: item.category,
          description: item.description,
          rationale: item.rationale,
        }
      : blank(),
  );
  function save(submit: boolean) {
    run(
      source ? "propose_from_topic" : "propose",
      { ...draft, c: C, submit, ...(source && { source }) },
      () => {
        link(undefined);
        edit({
          proposal_id: crypto.randomUUID(),
          title: "",
          category: "",
          description: "",
          rationale: "",
        });
      },
    );
  }
  return (
    <details id={item ? undefined : "new-proposal"} open={!item || undefined}>
      <summary>{t(item ? "editProposal" : "newProposal")}</summary>
      {source && <p>{t("fromTopic")}</p>}
      {(["title", "category", "description", "rationale"] as const).map((k) => (
        <label key={k}>
          {t(k === "description" ? "proposalBody" : k)}
          <textarea
            dir="auto"
            value={draft[k]}
            maxLength={
              { title: 120, category: 60, description: 4000, rationale: 2000 }[
                k
              ]
            }
            onChange={(e) => edit({ ...draft, [k]: e.target.value })}
          />
        </label>
      ))}
      <div className="row">
        <button onClick={() => save(false)}>{t("saveDraft")}</button>
        <button className="primary" onClick={() => save(true)}>
          {t("submitProposal")}
        </button>
      </div>
    </details>
  );
}

function Item({
  item: r,
  t,
  admin,
  run,
  owner,
  discuss,
  topic,
  changes,
}: Panel & {
  item: Proposal;
  run: Run;
  owner: string;
  topic?: string;
  changes: Change[];
}) {
  const rule = r.voting_policies;
  const [score, set] = useState<Tally>();
  const [failed, fail] = useState(false);
  const [why, note] = useState("");
  const vote = r.state === "voting";
  const [over, expired] = useState(Date.now() >= Date.parse(r.deadline));
  useEffect(() => {
    if (!vote && r.state !== "closed") return;
    must(sb.rpc("tally", { p: r.id }))
      .then(set)
      .catch(() => fail(true));
    if (vote) {
      const timer = setInterval(
        () => expired(Date.now() >= Date.parse(r.deadline)),
        1000,
      );
      return () => clearInterval(timer);
    }
  }, [r]);
  return (
    <article id={"proposal-" + r.id} className="card">
      <strong>
        <bdi>{r.title}</bdi> · <bdi>{r.category}</bdi>
      </strong>
      <p>
        {t(r.state)} · {t(rule.model)} · v{rule.version}
      </p>
      <p dir="auto">{r.description}</p>
      <p dir="auto">{r.rationale}</p>
      {r.reason && <p>{r.reason}</p>}
      {r.author === owner && ["draft", "clarify"].includes(r.state) && (
        <Editor t={t} run={run} item={r} />
      )}
      {admin && r.state === "submitted" && (
        <>
          <label>
            {t("reviewNote")}
            <textarea value={why} onChange={(e) => note(e.target.value)} />
          </label>
          {["published", "clarify", "rejected"].map((decision) => (
            <button
              key={decision}
              className={{ published: "primary", rejected: "danger" }[decision]}
              onClick={() => {
                if (confirm(t("sure")))
                  run("review_proposal", { p: r.id, decision, why });
              }}
            >
              {t(decision === "published" ? "publishProposal" : decision)}
            </button>
          ))}
        </>
      )}
      {r.state === "published" && (
        <>
          <p>{t("publishedWaiting")}</p>
          {admin && (
            <button
              className="primary"
              onClick={() => {
                if (confirm(t("freezeVote")))
                  run("review_proposal", {
                    p: r.id,
                    decision: "voting",
                    why: null,
                  });
              }}
            >
              {t("openVoting")}
            </button>
          )}
        </>
      )}
      {failed && <p role="alert">{t("error")}</p>}
      {score && (
        <>
          <p>
            {t("deadline")} ·{" "}
            <bdi dir="ltr">{new Date(r.deadline).toLocaleString()}</bdi>
          </p>
          <p>
            {t("threshold")} <bdi dir="ltr">&gt; {rule.threshold}%</bdi> ·{" "}
            {t("quorum")} <bdi dir="ltr">≥ {rule.quorum}%</bdi>
          </p>
          <p>
            {t("yourWeight")} ·{" "}
            <bdi dir="ltr">
              {score.mine} / {score.total}
            </bdi>
          </p>
          <p>
            {t("forVote")} {score.yes} · {t("againstVote")} {score.no} ·{" "}
            {t("support")} {score.support}%
          </p>
          <div
            className="support-bar"
            aria-hidden="true"
            style={{ "--support": score.support + "%" } as CSSProperties}
          />
          <p>
            {t("participants")} {score.participants} · {t("participation")}{" "}
            {score.participation}%
          </p>
          {score.choice !== null && (
            <p>
              {t("yourChoice")} · {t(score.choice ? "forVote" : "againstVote")}
            </p>
          )}
          {vote &&
            !over &&
            score.mine > 0 &&
            (score.choice === null || rule.changes) && (
              <div className="row">
                {[true, false].map((choice) => (
                  <button
                    key={String(choice)}
                    onClick={() => {
                      if (confirm(t("sure"))) run("vote", { p: r.id, choice });
                    }}
                  >
                    {t(choice ? "forVote" : "againstVote")}
                  </button>
                ))}
              </div>
            )}
          {vote && over && (
            <button onClick={() => run("close_vote", { p: r.id })}>
              {t("closeVote")}
            </button>
          )}
        </>
      )}
      {r.state === "closed" && (
        <strong>{t(r.passed ? "passed" : "notPassed")}</strong>
      )}
      {r.implementation && (
        <p>
          {t(r.implementation)} · {r.implementation_note}
        </p>
      )}
      {changes.map((x) => (
        <p key={x.area + x.version}>
          {t("ruleUpdated")} · {t(x.area)} · v{x.version}
        </p>
      ))}
      {discuss &&
        (topic || ["published", "voting", "closed"].includes(r.state)) && (
          <button
            type="button"
            onClick={() =>
              discuss(
                "forum",
                topic
                  ? { id: topic }
                  : { about: { area: "proposal", id: r.id, title: r.title } },
              )
            }
          >
            {t(topic ? "openDiscussion" : "startDiscussion")}
          </button>
        )}
      {admin && r.passed && (
        <select
          aria-label={t("implementation")}
          value={r.implementation}
          onChange={(e) => {
            const why = prompt(t("explainDecision"));
            if (why !== null)
              run("track_decision", { p: r.id, stage: e.target.value, why });
          }}
        >
          {["awaiting", "planned", "progress", "implemented", "infeasible"].map(
            (k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ),
          )}
        </select>
      )}
    </article>
  );
}

export default function Governance({
  t,
  admin,
  seed,
  shown,
  discuss,
}: Panel & { seed?: ProposalSeed; shown: boolean }) {
  const [topics, link] = useState<Record<string, string>>();
  const [changes, note] = useState<Change[]>([]);
  const [items, list] = useState<Proposal[]>([]);
  const [owner, identify] = useState("");
  const [rule, policy] = useState<Rule>();
  const [busy, working] = useState(false);
  const [error, fail] = useState(false);
  async function load() {
    try {
      identify(await must(sb.rpc("me")));
      const rules = await must(
        sb
          .from("voting_policies")
          .select("version,model,days,quorum,threshold,changes")
          .eq("community_id", C)
          .order("version", { ascending: false })
          .limit(1),
      );
      policy(rules[0]);
      list(
        await must(
          sb
            .from("proposals")
            .select("*,voting_policies(*)")
            .eq("community_id", C)
            .order("submitted_at", { ascending: false }),
        ),
      );
      fail(false);
    } catch {
      fail(true);
    }
    // Links are an addition. Proposals and votes work without them.
    const [linked, applied] = await Promise.allSettled([
      must(sb.rpc("proposal_topics", { c: C })),
      must(
        sb
          .from("community_rules")
          .select("area,version,decision")
          .eq("community_id", C)
          .not("decision", "is", null),
      ),
    ]);
    link(linked.status === "fulfilled" ? (linked.value ?? undefined) : undefined);
    note(applied.status === "fulfilled" ? (applied.value ?? []) : []);
  }
  useEffect(() => {
    // Others submit and vote while this screen is hidden, so it loads when opened.
    if (!shown) return;
    load();
    window.addEventListener("forum-change", load);
    return () => window.removeEventListener("forum-change", load);
  }, [admin, shown]);
  const run: Run = async (op, input, done) => {
    working(true);
    try {
      await must(sb.rpc(op, input));
      done?.();
      await load();
      window.dispatchEvent(new Event("reports-change"));
      window.dispatchEvent(new Event("proposals-change"));
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  };
  const voting = items.filter((x) => x.state === "voting");
  return (
    <section className="governance">
      <h2>{t("governance")}</h2>
      <fieldset disabled={busy}>
        <button className="refresh" onClick={load}>
          {t("refreshNotices")}
        </button>
        {!!voting.length && (
          <button
            className="refresh"
            onClick={() =>
              openRecord(".governance", "proposal-" + voting[0].id)
            }
          >
            {t("activeVotes")} · {voting.length}
          </button>
        )}
        {admin && rule && (
          <Policy t={t} rule={rule} run={run} key={rule.version} />
        )}
        {error && <p role="alert">{t("error")}</p>}
        <div className="proposals">
          <Editor
            key={seed && JSON.stringify(seed)}
            t={t}
            run={run}
            seed={seed}
          />
          <div className="stage">
            {[...voting, ...items.filter((x) => x.state !== "voting")].map(
              (item) => (
                <Item
                  key={item.id + item.state}
                  t={t}
                  admin={admin}
                  owner={owner}
                  item={item}
                  run={run}
                  discuss={topics && discuss}
                  topic={topics?.[item.id]}
                  changes={changes.filter((x) => x.decision === item.id)}
                />
              ),
            )}
          </div>
        </div>
      </fieldset>
    </section>
  );
}
