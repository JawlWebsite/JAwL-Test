import { useEffect, useRef, useState } from "react";
import { C, must, sb } from "../api";
import type { Copy, Language, Screen } from "../core/types";
import { Notes } from "./Notes";
import { RuleList, RulesEditor, type BaseRules } from "./Rules";
import {
  below,
  Finder,
  heading,
  More,
  Names,
  useRun,
  When,
  type PartProps,
  type Run,
} from "./shared";

type Rules = BaseRules & { review: boolean; waitlist: boolean; types: Copy[] };
type Item = {
  id: string;
  revision: number;
  title: string;
  category: Copy;
  type?: Copy;
  body?: string;
  link?: string;
  workshop: boolean;
  starts_at?: string;
  ends_at?: string;
  place?: string;
  seats?: number;
  minimum?: number;
  state: "pending" | "visible" | "declined" | "hidden" | "cancelled";
  /** The place in the list, also for an item not yet published. */
  at: string;
  published_at?: string;
  edited_at?: string;
  mine: boolean;
  author: string;
  reason?: string;
  status?: "registered" | "waiting";
  registered?: number;
  waiting?: number;
  over?: boolean;
  has_meeting?: boolean;
  /** Present only for those who take part, the host and the Founder. */
  meeting?: string;
  people?: { name: string; status: "registered" | "waiting" }[];
  topic?: string;
  place_in_line?: number;
};
type Overview = {
  version: number;
  rules: Rules;
  can: { suggest: boolean; host: boolean };
  pages: Item[];
  workshops: Item[];
};

const page = 20;
const problems: Record<string, string> = {
  "daily library limit": "libraryLimit",
  "item locked": "libraryLocked",
  "stale item": "libraryStale",
  "future date required": "workshopFuture",
  "balance required": "workshopBalance",
  "workshop full": "workshopFull",
  "workshop started": "workshopStarted",
  unavailable: "libraryUnavailable",
};
/** A stored time as the reader's local value for a date field. */
const local = (at?: string) => {
  if (!at) return "";
  const date = new Date(at);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
const instant = (value: string) =>
  value ? new Date(value).toISOString() : null;

function Editor({
  t,
  workshop,
  item,
  rules,
  run,
  done,
}: Screen & {
  workshop: boolean;
  item?: Item;
  rules: Rules;
  run: Run;
  done: (id: string) => void;
}) {
  const blank = {
    title: item?.title ?? "",
    category: item?.category ?? rules.categories[0],
    type: item?.type ?? rules.types[0],
    body: item?.body ?? "",
    link: item?.link ?? "",
    starts: local(item?.starts_at),
    ends: local(item?.ends_at),
    place: item?.place ?? "",
    seats: item?.seats?.toString() ?? "",
    minimum: item?.minimum?.toString() ?? "0",
    meeting: item?.meeting ?? "",
  };
  const [draft, edit] = useState(blank);
  // One ID until it is accepted, so a repeated request cannot add twice.
  const id = useRef(crypto.randomUUID() as string);
  const text = (
    key: "title" | "place" | "link",
    label: string,
    max: number,
    needed = false,
  ) => (
    <label>
      {t(label)}
      <input
        dir={key === "link" ? "ltr" : "auto"}
        type={key === "link" ? "url" : "text"}
        pattern={key === "link" ? "https://.+" : undefined}
        required={needed}
        maxLength={max}
        value={draft[key]}
        onChange={(e) => edit({ ...draft, [key]: e.target.value })}
      />
    </label>
  );
  const date = (key: "starts" | "ends", label: string) => (
    <label>
      {t(label)}
      <input
        type="datetime-local"
        required={key === "starts"}
        value={draft[key]}
        onChange={(e) => edit({ ...draft, [key]: e.target.value })}
      />
    </label>
  );
  const category = (
    <Names
      t={t}
      label="category"
      names={rules.categories}
      value={draft.category}
      change={(category) => edit({ ...draft, category })}
    />
  );
  // Everything a workshop can do without. A new one shows it only on request.
  const rest = (
    <>
      {!item && category}
      {text("link", "libraryLink", 500)}
      {workshop && (
        <>
          {date("ends", "workshopEnds")}
          <label>
            {t("workshopSeats")}
            <input
              type="number"
              min={1}
              max={10000}
              step={1}
              value={draft.seats}
              onChange={(e) => edit({ ...draft, seats: e.target.value })}
            />
          </label>
          <label>
            {t("workshopMinimum")}
            <input
              type="number"
              min={0}
              step="any"
              value={draft.minimum}
              onChange={(e) => edit({ ...draft, minimum: e.target.value })}
            />
          </label>
          <label>
            {t("workshopMeeting")}
            <textarea
              dir="auto"
              maxLength={1000}
              value={draft.meeting}
              onChange={(e) => edit({ ...draft, meeting: e.target.value })}
            />
          </label>
        </>
      )}
    </>
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const target = item?.id ?? id.current;
        const entry = {
          title: draft.title.trim(),
          category: draft.category,
          body: draft.body.trim(),
          link: draft.link.trim(),
          workshop,
          ...(workshop
            ? {
                // An unchanged time is sent as stored, with its seconds.
                starts_at:
                  draft.starts === blank.starts && item
                    ? item.starts_at
                    : instant(draft.starts),
                ends_at:
                  draft.ends === blank.ends && item
                    ? (item.ends_at ?? null)
                    : instant(draft.ends),
                place: draft.place.trim(),
                seats: draft.seats ? Number(draft.seats) : null,
                minimum: Number(draft.minimum || 0),
                meeting: draft.meeting.trim(),
              }
            : { type: draft.type }),
        };
        const sent = await run(() =>
          must(
            sb.rpc("save_item", {
              c: C,
              item_id: target,
              expected: item?.revision ?? 0,
              entry,
            }),
          ),
        );
        if (sent) {
          id.current = crypto.randomUUID();
          if (!item) edit(blank);
          done(target);
        }
      }}
    >
      {text("title", "title", 120, true)}
      {item && category}
      {!workshop && (
        <Names
          t={t}
          label="libraryType"
          names={rules.types}
          value={draft.type}
          change={(type) => edit({ ...draft, type })}
        />
      )}
      <label>
        {t("forumText")}
        <textarea
          dir="auto"
          required
          maxLength={10000}
          value={draft.body}
          onChange={(e) => edit({ ...draft, body: e.target.value })}
        />
      </label>
      {workshop && (
        <>
          {date("starts", "workshopStarts")}
          {text("place", "workshopPlace", 200)}
        </>
      )}
      {item ? rest : <More t={t}>{rest}</More>}
      <button
        className="primary"
        disabled={!draft.title.trim() || !draft.body.trim()}
      >
        {t(item ? "forumSave" : "librarySend")}
      </button>
    </form>
  );
}

/** A page from one text and an optional link. */
function Share({
  t,
  rules,
  run,
  done,
}: Screen & { rules: Rules; run: Run; done: (id: string) => void }) {
  const blank = {
    text: "",
    link: "",
    category: rules.categories[0],
    type: rules.types[0],
  };
  const [draft, edit] = useState(blank);
  // One ID until it is accepted, so a repeated request cannot add twice.
  const id = useRef(crypto.randomUUID() as string);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const target = id.current;
        const body = draft.text.trim();
        const sent = await run(() =>
          must(
            sb.rpc("save_item", {
              c: C,
              item_id: target,
              expected: 0,
              entry: {
                title: heading(body),
                category: draft.category,
                body,
                link: draft.link.trim(),
                workshop: false,
                type: draft.type,
              },
            }),
          ),
        );
        if (sent) {
          id.current = crypto.randomUUID();
          edit(blank);
          done(target);
        }
      }}
    >
      <label>
        {t("shareWhat")}
        <textarea
          dir="auto"
          rows={3}
          maxLength={10000}
          value={draft.text}
          onChange={(e) => edit({ ...draft, text: e.target.value })}
        />
      </label>
      <label>
        {t("shareLink")}
        <input
          dir="ltr"
          type="url"
          pattern="https://.+"
          placeholder="https://"
          maxLength={500}
          value={draft.link}
          onChange={(e) => edit({ ...draft, link: e.target.value })}
        />
      </label>
      <More t={t}>
        <Names
          t={t}
          label="category"
          names={rules.categories}
          value={draft.category}
          change={(category) => edit({ ...draft, category })}
        />
        <Names
          t={t}
          label="libraryType"
          names={rules.types}
          value={draft.type}
          change={(type) => edit({ ...draft, type })}
        />
      </More>
      <button className="primary" disabled={!draft.text.trim()}>
        {t("share")}
      </button>
    </form>
  );
}

/** The Founder's decisions that fit the item's state. */
function Decide({ t, item, run }: Screen & { item: Item; run: Run }) {
  const choices: [string, string][] =
    item.state === "pending"
      ? [
          ["approve", "forumApprove"],
          ["decline", "forumDecline"],
        ]
      : item.state === "hidden"
        ? [["restore", "forumRestore"]]
        : item.state === "visible"
          ? [
              ...(item.workshop && !item.over
                ? ([["cancel", "workshopCancel"]] as [string, string][])
                : []),
              ["hide", "forumHide"],
            ]
          : [];
  return choices.map(([decision, label]) => (
    <button
      key={decision}
      type="button"
      className={
        decision === "approve"
          ? "primary"
          : decision === "restore"
            ? undefined
            : "danger"
      }
      onClick={() => {
        const why =
          decision === "approve" ? null : prompt(t("explainDecision"));
        if (decision === "approve" ? confirm(t("sure")) : why?.trim())
          void run(() =>
            must(sb.rpc("decide_item", { p: item.id, decision, why })),
          );
      }}
    >
      {t(label)}
    </button>
  ));
}

function Seats({ t, item }: Screen & { item: Item }) {
  return (
    <>
      {t("workshopTaken")}{" "}
      <bdi>
        {item.registered}
        {item.seats && "/" + item.seats}
      </bdi>
      {!!item.waiting && (
        <>
          {" "}
          · {t("workshopLine")} {item.waiting}
        </>
      )}
    </>
  );
}

function List({
  t,
  items,
  open,
}: Screen & { items: Item[]; open: (id: string) => void }) {
  const lang = t("languageCode") as Language;
  return (
    <ul className="topics">
      {items.map((x) => (
        <li key={x.id}>
          <button type="button" onClick={() => open(x.id)}>
            <strong>
              <bdi>{x.title}</bdi>
            </strong>
            <span>
              <bdi>{(x.type ?? x.category)[lang]}</bdi>
              {x.type && (
                <>
                  {" "}
                  · <bdi>{x.category[lang]}</bdi>
                </>
              )}
              {x.workshop ? (
                <>
                  {" "}
                  · <When t={t} at={x.starts_at!} /> · <Seats t={t} item={x} />
                </>
              ) : (
                <>
                  {" "}
                  · <bdi>{x.author}</bdi>
                </>
              )}
              {x.status && (
                <>
                  {" "}
                  ·{" "}
                  {t(x.status === "registered" ? "workshopIn" : "workshopLine")}
                </>
              )}
              {x.state !== "visible" && <> · {t("post-" + x.state)}</>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Workshop({
  t,
  item,
  waitlist,
  run,
}: Screen & { item: Item; waitlist: boolean; run: Run }) {
  const full = !!item.seats && item.registered! >= item.seats;
  const signUp = (attend: boolean) =>
    run(() => must(sb.rpc("join_workshop", { p: item.id, attend })));
  const open = item.state === "visible" && !item.over;
  return (
    <>
      <dl className="dates">
        <div>
          <dt>{t("workshopStarts")}</dt>
          <dd>
            <When t={t} at={item.starts_at!} />
          </dd>
        </div>
        {item.ends_at && (
          <div>
            <dt>{t("workshopEnd")}</dt>
            <dd>
              <When t={t} at={item.ends_at} />
            </dd>
          </div>
        )}
        {item.place && (
          <div>
            <dt>{t("workshopWhere")}</dt>
            <dd>
              <bdi>{item.place}</bdi>
            </dd>
          </div>
        )}
        {!!item.minimum && (
          <div>
            <dt>{t("workshopMinimum")}</dt>
            <dd>
              <bdi>{item.minimum}</bdi>
            </dd>
          </div>
        )}
      </dl>
      <p>
        <Seats t={t} item={item} />
      </p>
      {item.meeting ? (
        <div className="meeting">
          <strong>{t("workshopDetails")}</strong>
          <p dir="auto">{item.meeting}</p>
        </div>
      ) : (
        item.has_meeting && open && <p>{t("workshopPrivate")}</p>
      )}
      {item.status && item.state === "visible" && (
        <p>
          <strong>
            {item.status === "registered"
              ? t("workshopIn")
              : `${t("workshopPosition")} ${item.place_in_line}`}
          </strong>
        </p>
      )}
      {!open ? (
        item.over && <p>{t("workshopStarted")}</p>
      ) : item.status ? (
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (confirm(t("sure"))) void signUp(false);
          }}
        >
          {t(
            item.status === "registered"
              ? "workshopLeave"
              : "workshopLeaveLine",
          )}
        </button>
      ) : full && !waitlist ? (
        <p>{t("workshopFull")}</p>
      ) : (
        <button
          type="button"
          className="primary"
          onClick={() => void signUp(true)}
        >
          {t(full ? "workshopWait" : "workshopJoin")}
        </button>
      )}
      {!!item.people?.length && (
        <details>
          <summary>
            {t("workshopPeople")} · {item.people.length}
          </summary>
          <ul>
            {item.people.map((x, i) => (
              <li key={i}>
                <bdi>{x.name}</bdi>
                {x.status === "waiting" && <> · {t("workshopLine")}</>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Details({
  t,
  item,
  rules,
  admin,
  run,
  visit,
}: Screen & {
  item: Item;
  rules: Rules;
  admin: boolean;
  run: Run;
  visit: PartProps["visit"];
}) {
  const lang = t("languageCode") as Language;
  const [editing, edit] = useState(false);
  const editable =
    ["pending", "visible", "hidden"].includes(item.state) &&
    (admin ||
      (item.mine &&
        (item.state === "pending" ||
          (item.state === "visible" && !rules.review))));
  return (
    <article className="stage item" id={"item-" + item.id}>
      <h3>
        <bdi>{item.title}</bdi>
      </h3>
      <p className="byline">
        {item.type && <bdi>{item.type[lang]}</bdi>}
        <bdi>{item.category[lang]}</bdi>
        <bdi>{item.author}</bdi>
        {item.published_at && <When t={t} at={item.published_at} />}
        {item.edited_at && <span>{t("forumEdited")}</span>}
        {item.state !== "visible" && <strong>{t("post-" + item.state)}</strong>}
      </p>
      {item.reason && <p dir="auto">{item.reason}</p>}
      {editing ? (
        <Editor
          t={t}
          workshop={item.workshop}
          item={item}
          rules={rules}
          run={run}
          done={() => edit(false)}
        />
      ) : (
        <>
          {below(item.title, item.body ?? "") && (
            <p className="body" dir="auto">
              {below(item.title, item.body ?? "")}
            </p>
          )}
          {item.link && (
            <p>
              <a href={item.link} target="_blank" rel="noopener noreferrer">
                {t("libraryVisit")} ·{" "}
                <bdi>{item.link.slice(8).split("/")[0]}</bdi>
              </a>
            </p>
          )}
          {item.workshop && (
            <Workshop t={t} item={item} waitlist={rules.waitlist} run={run} />
          )}
        </>
      )}
      <div className="row">
        {(item.topic || ["visible", "cancelled"].includes(item.state)) && (
          <button
            type="button"
            onClick={() =>
              visit(
                "forum",
                item.topic
                  ? { id: item.topic }
                  : {
                      about: {
                        area: "knowledge",
                        id: item.id,
                        title: item.title,
                      },
                    },
              )
            }
          >
            {t(item.topic ? "openDiscussion" : "startDiscussion")}
          </button>
        )}
        {editable && (
          <button type="button" onClick={() => edit(!editing)}>
            {t(editing ? "cancel" : "forumEdit")}
          </button>
        )}
        {admin && <Decide t={t} item={item} run={run} />}
        {!admin && item.mine && ["pending", "visible"].includes(item.state) && (
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (
                confirm(t("sure")) &&
                (await run(() =>
                  must(sb.rpc("withdraw_item", { p: item.id })),
                )) &&
                !(item.workshop && item.state === "visible")
              )
                visit("knowledge", {});
            }}
          >
            {t(
              item.workshop && item.state === "visible"
                ? "workshopCancel"
                : "libraryWithdraw",
            )}
          </button>
        )}
      </div>
      {(admin ? !item.mine : item.mine) && (
        <Notes
          t={t}
          area="knowledge"
          record={item.id}
          admin={admin}
          pending={item.state === "pending"}
          run={run}
        />
      )}
    </article>
  );
}

export default function Library({
  t,
  admin,
  target,
  visit,
  propose,
}: PartProps) {
  const lang = t("languageCode") as Language;
  const [data, show] = useState<Overview>();
  const [queue, wait] = useState<Item[]>([]);
  const [item, read] = useState<Item>();
  const [filter, choose] = useState<Copy>();
  const [words, search] = useState("");
  const [more, extend] = useState(false);
  const turn = useRef(0);
  const { busy, working, message, failed, fail, done, run } = useRun(
    load,
    problems,
  );
  const key = JSON.stringify([target.id, filter, words]);
  const open = (id: string) => visit("knowledge", { id });
  const list = () => visit("knowledge", {});

  async function loadList(last?: Item): Promise<Overview> {
    return must(
      sb.rpc("read_library", {
        c: C,
        label: filter ?? null,
        words: words || null,
        before_at: last?.at ?? null,
        before_id: last?.id ?? null,
      }),
    );
  }
  async function load() {
    const current = ++turn.current;
    try {
      const value = await loadList();
      const waiting = admin
        ? await must(sb.rpc("library_queue", { c: C }))
        : [];
      if (current !== turn.current) return;
      show({ ...value, pages: value.pages.slice(0, page) });
      extend(value.pages.length > page);
      wait(waiting);
      // The list stays usable when one item is gone.
      const found = target.id
        ? await must(sb.rpc("read_item", { p: target.id })).catch(() => null)
        : undefined;
      if (current !== turn.current) return;
      read(found ?? undefined);
      fail(found === null ? "libraryUnavailable" : "");
    } catch {
      if (current !== turn.current) return;
      read(undefined);
      fail("error");
    }
  }
  useEffect(() => {
    if (item && item.id !== target.id) read(undefined);
    void load();
    // A new discussion of an item changes its button.
    window.addEventListener("forum-change", load);
    return () => {
      turn.current++;
      window.removeEventListener("forum-change", load);
    };
  }, [key, admin]);
  async function next() {
    const current = turn.current;
    working(true);
    try {
      const value = await loadList(data!.pages.at(-1));
      if (current !== turn.current) return;
      show({
        ...data!,
        pages: [...data!.pages, ...value.pages.slice(0, page)],
      });
      extend(value.pages.length > page);
    } catch {
      fail("error");
    } finally {
      working(false);
    }
  }
  if (!data)
    return (
      <section className="library">
        <h2>{t("knowledge")}</h2>
        {failed && (
          <>
            <p role="alert">{t(failed)}</p>
            <button onClick={load}>{t("refreshNotices")}</button>
          </>
        )}
      </section>
    );
  const { rules, can } = data;
  const ahead = data.workshops.filter((x) => !x.over);
  const past = data.workshops.filter((x) => x.over);
  return (
    <section className="library">
      <h2>{t("knowledge")}</h2>
      <fieldset disabled={busy}>
        <button className="refresh" onClick={target.id ? list : load}>
          {t(target.id ? "libraryBack" : "refreshNotices")}
        </button>
        {!rules.enabled && <p>{t("knowledgeOff")}</p>}
        {failed && <p role="alert">{t(failed)}</p>}
        <p role="status">{message && t(message)}</p>
        {target.id ? (
          item && (
            <Details
              key={item.id + item.revision}
              t={t}
              item={item}
              rules={rules}
              admin={admin}
              run={run}
              visit={visit}
            />
          )
        ) : (
          <>
            {admin && (
              <>
                {!!queue.length && (
                  <section className="forumQueue">
                    <h3>
                      {t("forumQueue")} · {queue.length}
                    </h3>
                    <List t={t} items={queue} open={open} />
                  </section>
                )}
              </>
            )}
            <div className="proposals">
              {(can.suggest || can.host) && (
                <div className="compose">
                  <h3>{t("shareKnowledge")}</h3>
                  {!admin && rules.review && <p>{t("libraryReviewNote")}</p>}
                  {can.suggest && (
                    <Share t={t} rules={rules} run={run} done={open} />
                  )}
                  {can.host && (
                    <details>
                      <summary>{t("workshopNew")}</summary>
                      <Editor
                        t={t}
                        workshop
                        rules={rules}
                        run={run}
                        done={open}
                      />
                    </details>
                  )}
                </div>
              )}
              {rules.enabled && !can.suggest && !can.host && (
                <p>{t("libraryCannot")}</p>
              )}
              <div className="stage">
                <Finder
                  t={t}
                  categories={rules.categories}
                  filter={filter}
                  choose={choose}
                  search={search}
                />
                <h3>{t("workshops")}</h3>
                {ahead.length ? (
                  <List t={t} items={ahead} open={open} />
                ) : (
                  <p>{t("workshopsNone")}</p>
                )}
                {!!past.length && (
                  <details>
                    <summary>{t("workshopsPast")}</summary>
                    <List t={t} items={past} open={open} />
                  </details>
                )}
                <h3>{t("libraryPages")}</h3>
                {data.pages.length ? (
                  <List t={t} items={data.pages} open={open} />
                ) : (
                  <p>{t("libraryNone")}</p>
                )}
                {more && <button onClick={next}>{t("more")}</button>}
              </div>
            </div>
            {rules.enabled && (
              <More t={t}>
                <RuleList
                  t={t}
                  area="knowledge"
                  rules={rules}
                  propose={
                    propose &&
                    (() =>
                      propose({
                        title: "",
                        category: t("knowledgeRules"),
                        description: "",
                      }))
                  }
                />
              </More>
            )}
            {admin && (
              <RulesEditor
                key={data.version}
                t={t}
                area="knowledge"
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
