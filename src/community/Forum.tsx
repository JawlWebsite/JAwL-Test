import { useEffect, useRef, useState, type ReactNode } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";
import { Notes } from "./Notes";
import { RuleList, RulesEditor, type BaseRules } from "./Rules";
import {
  below,
  heading,
  More,
  Names,
  useRun,
  When,
  type About,
  type Area,
  type PartProps,
  type Run,
} from "./shared";

type Rules = BaseRules & { review: "none" | "topics" | "all" };

type Post = {
  id: string;
  topic?: string;
  state: "pending" | "visible" | "declined" | "hidden" | "removed";
  closed: boolean;
  created_at: string;
  /** Text and author are absent when the post is hidden from the reader. */
  title?: string;
  category?: Copy;
  body?: string;
  author?: string;
  founder?: boolean;
  mine?: boolean;
  edited_at?: string;
  reason?: string;
};
type Listed = Post & { replies: number; active_at: string };
type Linked = { id: string; title: string; state: string };
type Topic = Post & { posts: Post[]; proposals: Linked[] };
/** The record this topic is about, when the reader may see it. */
type Source = { area: Exclude<Area, "forum">; id: string; title: string };
type Report = { id: string; details: string; seen: string; reporter: string };
type Waiting = Post & { heading: string; reports: Report[] };
type Overview = {
  version: number;
  rules: Rules;
  can: { start: boolean; reply: boolean };
  topics: Listed[];
};

const page = 20;
const problems: Record<string, string> = {
  "daily forum limit": "forumLimit",
  "topic closed": "forumTopicClosed",
  "post locked": "forumLocked",
  "discussion exists": "forumExists",
  unavailable: "forumUnavailable",
  "too many requests": "try_later",
};

function Fields({
  t,
  topic,
  rules,
  start,
  send,
  action,
  children,
}: Screen & {
  topic: boolean;
  rules: Rules;
  start?: { title?: string; category?: Copy; body?: string };
  send: (
    id: string,
    title: string | null,
    category: Copy | null,
    body: string,
  ) => Promise<boolean>;
  action: string;
  children?: ReactNode;
}) {
  const lang = t("languageCode") as Language;
  const blank = {
    title: start?.title ?? "",
    category: start?.category ?? rules.categories[0],
    body: start?.body ?? "",
  };
  const [draft, edit] = useState(blank);
  // One ID until it is accepted, so a repeated request cannot post twice.
  const id = useRef(crypto.randomUUID() as string);
  // An edited topic keeps its category even if the Founder has since removed it.
  const choices = [
    ...(start?.category &&
    !rules.categories.some(
      (x) => x.he === start.category!.he && x.en === start.category!.en,
    )
      ? [start.category]
      : []),
    ...rules.categories,
  ];
  const chosen = choices.findIndex(
    (x) => x.he === draft.category.he && x.en === draft.category.en,
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await send(
            id.current,
            topic ? draft.title.trim() : null,
            topic ? choices[Math.max(chosen, 0)] : null,
            draft.body.trim(),
          )
        ) {
          id.current = crypto.randomUUID();
          edit(blank);
        }
      }}
    >
      {children}
      {topic && (
        <>
          <label>
            {t("title")}
            <input
              dir="auto"
              maxLength={120}
              value={draft.title}
              onChange={(e) => edit({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            {t("category")}
            <select
              value={Math.max(chosen, 0)}
              onChange={(e) =>
                edit({ ...draft, category: choices[Number(e.target.value)] })
              }
            >
              {choices.map((x, i) => (
                <option key={i} value={i}>
                  {x[lang]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        {t(topic ? "forumText" : "forumReplyText")}
        <textarea
          dir="auto"
          maxLength={4000}
          value={draft.body}
          onChange={(e) => edit({ ...draft, body: e.target.value })}
        />
      </label>
      <button
        className="primary"
        disabled={!draft.body.trim() || (topic && !draft.title.trim())}
      >
        {t(action)}
      </button>
    </form>
  );
}

/** A new discussion from one text. */
function Start({
  t,
  rules,
  about,
  send,
  children,
}: Screen & {
  rules: Rules;
  about?: About;
  send: (
    id: string,
    title: string,
    category: Copy,
    body: string,
  ) => Promise<boolean>;
  children?: ReactNode;
}) {
  const [text, write] = useState("");
  const [category, choose] = useState(rules.categories[0]);
  // One ID until it is accepted, so a repeated request cannot post twice.
  const id = useRef(crypto.randomUUID() as string);
  return (
    <form
      className="compose"
      onSubmit={async (e) => {
        e.preventDefault();
        const body = text.trim();
        const title = about?.title ?? heading(body);
        if (await send(id.current, title, category, body)) {
          id.current = crypto.randomUUID();
          write("");
        }
      }}
    >
      <h3>{t("discussNew")}</h3>
      {children}
      <label>
        {t("discussWhat")}
        <textarea
          dir="auto"
          rows={3}
          maxLength={4000}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <More t={t}>
        <Names
          t={t}
          label="category"
          names={rules.categories}
          value={category}
          change={choose}
        />
      </More>
      <button className="primary" disabled={!text.trim()}>
        {t("publish")}
      </button>
    </form>
  );
}

function Entry({
  t,
  post,
  rules,
  admin,
  locked,
  run,
}: Screen & {
  post: Post;
  rules: Rules;
  admin: boolean;
  locked: boolean;
  run: Run;
}) {
  const [editing, edit] = useState(false);
  const [report, write] = useState("");
  const topic = !post.topic;
  if (post.body === undefined)
    return (
      <article id={"post-" + post.id} className="card post">
        <p>{t("post-" + post.state)}</p>
      </article>
    );
  function moderate(decision: string, needed = true) {
    const why = needed ? prompt(t("explainDecision")) : null;
    if (needed ? !why?.trim() : !confirm(t("sure"))) return;
    void run(() =>
      must(sb.rpc("moderate_post", { p: post.id, decision, why })),
    );
  }
  return (
    <article id={"post-" + post.id} className="card post">
      <p className="byline">
        <strong>
          <bdi>{post.author}</bdi>
        </strong>
        {post.founder && <span>{t("who-founder")}</span>}
        <When t={t} at={post.created_at} />
        {post.edited_at && post.state !== "removed" && (
          <span>{t("forumEdited")}</span>
        )}
        {post.state !== "visible" && <strong>{t("post-" + post.state)}</strong>}
      </p>
      {editing ? (
        <Fields
          t={t}
          topic={topic}
          rules={rules}
          start={post}
          action="forumSave"
          send={async (_, heading, label, content) => {
            const done = await run(() =>
              must(
                sb.rpc("edit_post", { p: post.id, heading, label, content }),
              ),
            );
            if (done) edit(false);
            return done;
          }}
        >
          {!admin &&
            (rules.review === "all" ||
              (topic && rules.review === "topics")) && (
              <p>{t("forumEditReview")}</p>
            )}
        </Fields>
      ) : (
        below(topic ? post.title : undefined, post.body) && (
          <p className="body" dir="auto">
            {below(topic ? post.title : undefined, post.body)}
          </p>
        )
      )}
      {post.reason && <p dir="auto">{post.reason}</p>}
      <div className="row">
        {post.mine && ["pending", "visible"].includes(post.state) && (
          <>
            {!locked && (
              <button type="button" onClick={() => edit(!editing)}>
                {t(editing ? "cancel" : "forumEdit")}
              </button>
            )}
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (confirm(t("forumRemoveConfirm")))
                  void run(() => must(sb.rpc("remove_post", { p: post.id })));
              }}
            >
              {t("remove")}
            </button>
          </>
        )}
        {admin && (
          <>
            {post.state === "pending" && (
              <>
                <button
                  type="button"
                  className="primary"
                  onClick={() => moderate("approve", false)}
                >
                  {t("forumApprove")}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => moderate("decline")}
                >
                  {t("forumDecline")}
                </button>
              </>
            )}
            {post.state === "visible" && !post.mine && (
              <button
                type="button"
                className="danger"
                onClick={() => moderate("hide")}
              >
                {t("forumHide")}
              </button>
            )}
            {post.state === "hidden" && (
              <button type="button" onClick={() => moderate("restore")}>
                {t("forumRestore")}
              </button>
            )}
            {topic &&
              (post.closed ? (
                <button type="button" onClick={() => moderate("reopen", false)}>
                  {t("forumReopen")}
                </button>
              ) : (
                post.state === "visible" && (
                  <button type="button" onClick={() => moderate("close")}>
                    {t("forumClose")}
                  </button>
                )
              ))}
          </>
        )}
      </div>
      {topic &&
        post.state !== "removed" &&
        (admin ? !post.mine : post.mine) && (
          <Notes
            t={t}
            area="forum"
            record={post.id}
            admin={admin}
            pending={post.state === "pending"}
            run={run}
          />
        )}
      {!post.mine && !admin && post.state === "visible" && (
        <details>
          <summary>{t("forumFlag")}</summary>
          <label>
            {t("forumReportWhy")}
            <textarea
              dir="auto"
              maxLength={1000}
              value={report}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={!report.trim()}
            onClick={async () => {
              if (
                await run(() =>
                  must(
                    sb.rpc("report_post", { p: post.id, explanation: report }),
                  ),
                )
              )
                write("");
            }}
          >
            {t("send")}
          </button>
        </details>
      )}
    </article>
  );
}

function Queue({
  t,
  items,
  open,
  run,
}: Screen & { items: Waiting[]; open: (topic: string) => void; run: Run }) {
  if (!items.length) return null;
  return (
    <section className="forumQueue">
      <h3>
        {t("forumQueue")} · {items.length}
      </h3>
      {items.map((x) => (
        <article key={x.id} className="card">
          <strong>
            <bdi>{x.heading}</bdi> · <bdi>{x.author}</bdi> ·{" "}
            {t("post-" + x.state)}
          </strong>
          <p className="body" dir="auto">
            {x.body}
          </p>
          {x.reports.map((r) => (
            <div key={r.id} className="reported">
              <p dir="auto">
                <strong>
                  {t("forumReportFrom")} <bdi>{r.reporter}</bdi>
                </strong>{" "}
                {r.details}
              </p>
              {!r.seen.endsWith(x.body ?? "") && (
                <blockquote dir="auto">
                  {t("forumReported")} {r.seen}
                </blockquote>
              )}
            </div>
          ))}
          <div className="row">
            <button type="button" onClick={() => open(x.topic ?? x.id)}>
              {t("forumOpen")}
            </button>
            {(x.state === "pending" ? ["approve", "decline"] : []).map((d) => (
              <button
                key={d}
                type="button"
                className={d === "approve" ? "primary" : "danger"}
                onClick={() => {
                  const why =
                    d === "approve" ? null : prompt(t("explainDecision"));
                  if (d === "approve" ? confirm(t("sure")) : why?.trim())
                    void run(() =>
                      must(
                        sb.rpc("moderate_post", { p: x.id, decision: d, why }),
                      ),
                    );
                }}
              >
                {t(d === "approve" ? "forumApprove" : "forumDecline")}
              </button>
            ))}
            {!!x.reports.length &&
              (x.state === "visible" ? ["hide", "keep"] : ["keep"]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={d === "hide" ? "danger" : undefined}
                  onClick={() => {
                    const why = prompt(t("explainDecision"));
                    if (why?.trim())
                      void run(() =>
                        must(
                          sb.rpc("moderate_post", {
                            p: x.id,
                            decision: d,
                            why,
                          }),
                        ),
                      );
                  }}
                >
                  {t(d === "hide" ? "forumHide" : "forumKeep")}
                </button>
              ))}
          </div>
        </article>
      ))}
    </section>
  );
}

export default function Forum({
  t,
  admin,
  target,
  visit,
  propose,
  proposal,
}: PartProps) {
  const lang = t("languageCode") as Language;
  const [data, show] = useState<Overview>();
  const [queue, wait] = useState<Waiting[]>([]);
  const [topic, read] = useState<Topic>();
  const [sources, link] = useState<Source[]>([]);
  const [filter, choose] = useState<Copy>();
  const [more, extend] = useState(false);
  const { busy, working, message, failed, fail, done, run } = useRun(
    load,
    problems,
  );
  const turn = useRef(0);
  const key = JSON.stringify([target.id, filter]);

  async function loadList(last?: Listed) {
    const value: Overview = await must(
      sb.rpc("read_forum", {
        c: C,
        label: filter ?? null,
        before_at: last?.active_at ?? null,
        before_id: last?.id ?? null,
      }),
    );
    const rows = value.topics.slice(0, page);
    return {
      ...value,
      topics: last ? [...data!.topics, ...rows] : rows,
      extra: value.topics.length > page,
    };
  }
  async function loadTopic(id: string, last?: Post) {
    const value: Topic = await must(
      sb.rpc("read_topic", {
        p: id,
        after_at: last?.created_at ?? null,
        after_id: last?.id ?? null,
      }),
    );
    const rows = value.posts.slice(0, 50);
    return {
      ...value,
      posts: last ? [...topic!.posts, ...rows] : rows,
      extra: value.posts.length > 50,
    };
  }
  async function load() {
    const current = ++turn.current;
    try {
      const { extra, ...list } = await loadList();
      const waiting = admin ? await must(sb.rpc("forum_queue", { c: C })) : [];
      const found = target.id ? await loadTopic(target.id) : undefined;
      // An addition. The discussion works without it.
      const about = found
        ? await must(sb.rpc("topic_source", { p: found.id })).catch(() => [])
        : [];
      if (current !== turn.current) return;
      show(list);
      wait(waiting);
      read(found);
      link(about);
      extend(found ? found.extra : extra);
      fail("");
    } catch {
      if (current !== turn.current) return;
      read(undefined);
      fail(target.id ? "forumUnavailable" : "error");
    }
  }
  useEffect(() => {
    if (topic && topic.id !== target.id) read(undefined);
    void load();
    window.addEventListener("proposals-change", load);
    return () => {
      turn.current++;
      window.removeEventListener("proposals-change", load);
    };
  }, [key, admin]);
  async function next() {
    const current = turn.current;
    working(true);
    try {
      if (topic) {
        // Continue after the last reply that is already shown.
        const { extra, ...value } = await loadTopic(
          topic.id,
          topic.posts.at(-1),
        );
        if (current !== turn.current) return;
        read(value);
        extend(extra);
      } else {
        const { extra, ...value } = await loadList(data!.topics.at(-1));
        if (current !== turn.current) return;
        show(value);
        extend(extra);
      }
    } catch {
      fail("error");
    } finally {
      working(false);
    }
  }
  if (!data)
    return (
      <section className="forum">
        <h2>{t("forum")}</h2>
        {failed && (
          <>
            <p role="alert">{t(failed)}</p>
            <button onClick={load}>{t("refreshNotices")}</button>
          </>
        )}
      </section>
    );
  const { rules, can } = data;
  const about = target.about;
  const open = (id: string) => visit("forum", { id });
  const submit =
    (parent: string | null) =>
    async (
      id: string,
      heading: string | null,
      category: Copy | null,
      content: string,
    ) => {
      const item = !parent && about?.area !== "proposal" ? about : undefined;
      const sent = await run(() =>
        must(
          item
            ? sb.rpc("discuss_record", {
                c: C,
                kind: item.area,
                record_id: item.id,
                post_id: id,
                heading,
                category,
                content,
              })
            : sb.rpc("submit_post", {
                c: C,
                post_id: id,
                parent,
                heading,
                category,
                content,
                about: (!parent && about?.id) || null,
              }),
        ),
      );
      if (sent && !parent) open(id);
      return sent;
    };
  return (
    <section className="forum">
      <h2>{t("forum")}</h2>
      <fieldset disabled={busy}>
        {topic ? (
          <button className="refresh" onClick={() => visit("forum", {})}>
            {t("forumBack")}
          </button>
        ) : (
          <button className="refresh" onClick={load}>
            {t("refreshNotices")}
          </button>
        )}
        {!rules.enabled && <p>{t("forumOff")}</p>}
        {failed && (
          <p role="alert">
            {t(failed)}{" "}
            {target.id && !topic && (
              <button onClick={() => visit("forum", {})}>
                {t("forumBack")}
              </button>
            )}
          </p>
        )}
        <p role="status">{message && t(message)}</p>
        {topic ? (
          <div className="stage thread" id={"topic-" + topic.id}>
            <h3>
              <bdi>{topic.title ?? t("post-" + topic.state)}</bdi>
            </h3>
            {topic.category && (
              <p>
                <bdi>{topic.category[lang]}</bdi>
                {topic.closed && <> · {t("forumTopicClosed")}</>}
              </p>
            )}
            <Entry
              key={topic.id + (topic.edited_at ?? "")}
              t={t}
              post={topic}
              rules={rules}
              admin={admin}
              locked={topic.closed}
              run={run}
            />
            {!!topic.proposals.length && (
              <p className="linked">
                {t("forumProposals")}{" "}
                {topic.proposals.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    disabled={!proposal}
                    onClick={() => proposal?.(x.id)}
                  >
                    <bdi>{x.title}</bdi> · {t(x.state)}
                  </button>
                ))}
              </p>
            )}
            {sources.map((x) => (
              <p className="linked" key={x.id}>
                {t("libraryFrom")}{" "}
                <button
                  type="button"
                  onClick={() => visit(x.area, { id: x.id })}
                >
                  <bdi>{x.title}</bdi>
                </button>
              </p>
            ))}
            {propose && topic.state === "visible" && (
              <button
                type="button"
                onClick={() =>
                  propose({
                    source: topic.id,
                    title: topic.title!,
                    category: topic.category![lang],
                    description: below(topic.title, topic.body!),
                  })
                }
              >
                {t("forumToProposal")}
              </button>
            )}
            {topic.posts.map((x) => (
              <Entry
                key={x.id + (x.edited_at ?? "")}
                t={t}
                post={x}
                rules={rules}
                admin={admin}
                locked={topic.closed || topic.state !== "visible"}
                run={run}
              />
            ))}
            {more && <button onClick={next}>{t("more")}</button>}
            {topic.state === "visible" &&
              !topic.closed &&
              (can.reply ? (
                <Fields
                  t={t}
                  topic={false}
                  rules={rules}
                  action="forumReplySend"
                  send={submit(topic.id)}
                />
              ) : (
                rules.enabled && <p>{t("forumCannotReply")}</p>
              ))}
          </div>
        ) : target.id && !failed ? null : (
          <>
            {admin && <Queue t={t} items={queue} open={open} run={run} />}
            <div className="proposals">
              {can.start ? (
                <Start
                  key={about?.id ?? "new"}
                  t={t}
                  rules={rules}
                  about={about}
                  send={submit(null)}
                >
                  {about && (
                    <p>
                      {t(
                        about.area === "proposal"
                          ? "forumAbout"
                          : "libraryFrom",
                      )}{" "}
                      <bdi>{about.title}</bdi>
                    </p>
                  )}
                  {!admin && rules.review !== "none" && (
                    <p>{t("forumReviewNote")}</p>
                  )}
                </Start>
              ) : (
                rules.enabled && <p>{t("forumCannotStart")}</p>
              )}
              <div className="stage">
                <h3>{t("discussRecent")}</h3>
                {!data.topics.length && <p>{t("forumEmpty")}</p>}
                <ul className="topics">
                  {data.topics.map((x) => (
                    <li key={x.id}>
                      <button type="button" onClick={() => open(x.id)}>
                        <strong>
                          <bdi>{x.title ?? t("post-" + x.state)}</bdi>
                        </strong>
                        <span>
                          {x.category && (
                            <>
                              <bdi>{x.category[lang]}</bdi> ·{" "}
                              <bdi>{x.author}</bdi> ·{" "}
                            </>
                          )}
                          {t("forumReplies")} {x.replies} ·{" "}
                          <When t={t} at={x.active_at} />
                          {x.closed && <> · {t("forumTopicClosed")}</>}
                          {x.state !== "visible" && x.title && (
                            <> · {t("post-" + x.state)}</>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {more && <button onClick={next}>{t("more")}</button>}
              </div>
            </div>
            <More t={t}>
              <label>
                {t("category")}
                <select
                  value={filter ? JSON.stringify(filter) : ""}
                  onChange={(e) =>
                    choose(
                      e.target.value ? JSON.parse(e.target.value) : undefined,
                    )
                  }
                >
                  <option value="">{t("allCategories")}</option>
                  {rules.categories.map((x) => (
                    <option key={JSON.stringify(x)} value={JSON.stringify(x)}>
                      {x[lang]}
                    </option>
                  ))}
                </select>
              </label>
              {rules.enabled && (
                <RuleList
                  t={t}
                  area="forum"
                  rules={rules}
                  propose={
                    propose &&
                    (() =>
                      propose({
                        title: "",
                        category: t("forumRules"),
                        description: "",
                      }))
                  }
                />
              )}
            </More>
            {admin && (
              <RulesEditor
                key={data.version}
                t={t}
                area="forum"
                version={data.version}
                rules={rules}
                saved={() => {
                  void load();
                  done();
                }}
              />
            )}
          </>
        )}
      </fieldset>
    </section>
  );
}
