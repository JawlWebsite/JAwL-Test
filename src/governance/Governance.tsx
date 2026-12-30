import type { CSSProperties } from "react";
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
/** The answers to a submitted proposal: button, question before it, and whether a note is required. */
const answers = [
  {
    decision: "published",
    label: "publishProposal",
    ask: "publishAsk",
    look: "primary",
  },
  { decision: "clarify", label: "askClarify", ask: "clarifyAsk", noted: true },
  {
    decision: "rejected",
    label: "rejectProposal",
    ask: "rejectAsk",
    look: "danger",
    noted: true,
  },
];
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
  // Fields of an earlier proposal stay editable. A new one does not ask for them.
  const kept = (["category", "rationale"] as const).filter((k) => item?.[k]);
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
    <section className="compose" id={item ? undefined : "new-proposal"}>
      <h3>{t(item ? "editProposal" : "newProposal")}</h3>
      {source && <p>{t("fromTopic")}</p>}
      <label>
        {t("proposeWhat")}
        <textarea
          dir="auto"
          rows={2}
          value={draft.title}
          maxLength={120}
          onChange={(e) => edit({ ...draft, title: e.target.value })}
        />
      </label>
      <details open={!!draft.description || undefined}>
        <summary>{t("proposeWhy")}</summary>
        <textarea
          aria-label={t("proposeWhy")}
          dir="auto"
          value={draft.description}
          maxLength={4000}
          onChange={(e) => edit({ ...draft, description: e.target.value })}
        />
        {kept.map((k) => (
          <label key={k}>
            {t(k)}
            <textarea
              dir="auto"
              rows={k === "category" ? 1 : 3}
              value={draft[k]}
              maxLength={k === "category" ? 60 : 2000}
              onChange={(e) => edit({ ...draft, [k]: e.target.value })}
            />
          </label>
        ))}
        <button disabled={!draft.title.trim()} onClick={() => save(false)}>
          {t("saveDraft")}
        </button>
      </details>
      <button
        className="primary"
        disabled={!draft.title.trim()}
        onClick={() => save(true)}
      >
        {t("sendProposal")}
      </button>
    </section>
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
  const lang = t("languageCode") === "he" ? "he-IL" : "en-GB";
  const reviewing = admin && r.state === "submitted";
  return (
    <article id={"proposal-" + r.id} className="card">
      <h4>
        <bdi>{r.title}</bdi>
      </h4>
      <p className="byline">
        {vote ? (
          <span>
            {t("voteEnds")}
            <bdi>{new Date(r.deadline).toLocaleDateString(lang)}</bdi>
          </span>
        ) : r.state === "closed" ? (
          t(r.passed ? "passed" : "notPassed")
        ) : (
          t(r.state)
        )}
      </p>
      {vote && score && (
        <>
          <p>
            {t("votePower")} · <bdi dir="ltr">{score.mine}</bdi>
          </p>
          {score.choice !== null && (
            <p>
              {t("yourChoice")} · {t(score.choice ? "forVote" : "againstVote")}
            </p>
          )}
          {!over &&
            score.mine > 0 &&
            (score.choice === null || rule.changes) && (
              <div className="row ballot">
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
          {over && (
            <button onClick={() => run("close_vote", { p: r.id })}>
              {t("closeVote")}
            </button>
          )}
        </>
      )}
      {failed && <p role="alert">{t("error")}</p>}
      {r.reason && <p>{r.reason}</p>}
      {r.author === owner && ["draft", "clarify"].includes(r.state) && (
        <Editor t={t} run={run} item={r} />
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
      <details open={reviewing || undefined}>
        <summary>
          {t(vote || r.state === "closed" ? "voteDetails" : "proposalDetails")}
        </summary>
        {r.description && <p dir="auto">{r.description}</p>}
        {r.rationale && <p dir="auto">{r.rationale}</p>}
        <p>
          {r.category && (
            <>
              <bdi>{r.category}</bdi> ·{" "}
            </>
          )}
          {t(rule.model)} · v{rule.version}
        </p>
        {score && (
          <>
            <p>
              {t("deadline")} ·{" "}
              <bdi dir="ltr">{new Date(r.deadline).toLocaleString(lang)}</bdi>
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
            {!vote && score.choice !== null && (
              <p>
                {t("yourChoice")} ·{" "}
                {t(score.choice ? "forVote" : "againstVote")}
              </p>
            )}
          </>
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
            {[
              "awaiting",
              "planned",
              "progress",
              "implemented",
              "infeasible",
            ].map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
        )}
      </details>
      {reviewing && (
        <>
          <label>
            {t("proposalNote")}
            <textarea value={why} onChange={(e) => note(e.target.value)} />
          </label>
          {answers.map(({ decision, label, ask, look, noted }) => (
            <button
              key={decision}
              className={look}
              disabled={noted && !why.trim()}
              onClick={() => {
                if (confirm(t(ask)))
                  run("review_proposal", { p: r.id, decision, why });
              }}
            >
              {t(label)}
            </button>
          ))}
        </>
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
    link(
      linked.status === "fulfilled" ? (linked.value ?? undefined) : undefined,
    );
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
  const show = (rows: Proposal[]) =>
    rows.map((item) => (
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
    ));
  const past = ["closed", "rejected"];
  const voting = items.filter((x) => x.state === "voting");
  const waiting = items.filter((x) => ![...past, "voting"].includes(x.state));
  const closed = items.filter((x) => past.includes(x.state));
  return (
    <section className="governance">
      <h2>{t("governance")}</h2>
      <fieldset disabled={busy}>
        <button className="refresh" onClick={load}>
          {t("refreshNotices")}
        </button>
        {error && <p role="alert">{t("error")}</p>}
        <div className="proposals">
          <Editor
            key={seed && JSON.stringify(seed)}
            t={t}
            run={run}
            seed={seed}
          />
          <div className="stage">
            {show(waiting)}
            {!!voting.length && <h3>{t("openVotes")}</h3>}
            {show(voting)}
            {!!closed.length && (
              <details className="past-votes">
                <summary>
                  {t("pastVotes")} · {closed.length}
                </summary>
                {show(closed)}
              </details>
            )}
          </div>
        </div>
        {admin && rule && (
          <Policy t={t} rule={rule} run={run} key={rule.version} />
        )}
      </fieldset>
    </section>
  );
}
