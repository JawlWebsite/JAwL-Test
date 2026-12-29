import { useEffect, useRef, useState } from "react";
import { C, must, sb } from "../api";
import { PhotoPicker, sendPhoto, Thumb } from "../core/photo";
import type { Copy, Language, Screen } from "../core/types";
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

type Kind = "borrow" | "keep";
type Rules = BaseRules & {
  approval: boolean;
  uses: "both" | Kind;
  line: boolean;
  days: number;
  conditions: Copy[];
};
type Request = {
  id: string;
  kind: Kind;
  days?: number;
  state:
    "waiting" | "out" | "returned" | "kept" | "lost" | "declined" | "cancelled";
  due_at?: string;
  late: boolean;
  reason?: string;
  line?: number;
};
/** For the Founder only. */
type Past = Request & {
  name: string;
  note?: string;
  asked_at: string;
  handed_at?: string;
  closed_at?: string;
};
type Thing = {
  id: string;
  revision: number;
  title: string;
  category: Copy;
  condition: Copy;
  body?: string;
  photo: string;
  state: "offered" | "available" | "out" | "kept" | "declined" | "retired";
  at: string;
  edited_at?: string;
  mine: boolean;
  author: string;
  reason?: string;
  back_at?: string;
  waiting: number;
  /** The reader's own latest request. */
  request?: Request;
  history?: Past[];
  topic?: string;
  holder?: string;
  late?: boolean;
};
type Overview = {
  version: number;
  rules: Rules;
  can: { offer: boolean; request: boolean };
  objects: Thing[];
  own: Thing[];
};
type Queue = { offers: Thing[]; requests: Thing[]; loans: Thing[] };

const page = 20;
const problems: Record<string, string> = {
  "daily store limit": "storeDaily",
  "store limit": "storeLimit",
  "object taken": "storeTaken",
  "invalid days": "storeDaysInvalid",
  "item locked": "libraryLocked",
  "stale item": "libraryStale",
  "proof unavailable": "storePhotoUsed",
  "Demo photo limit": "photoQuota",
  photoInput: "photoInput",
  photoDecode: "photoDecode",
  photoTooLarge: "photoTooLarge",
  photoUpload: "photoUpload",
  photoVerify: "storePhotoUsed",
  unavailable: "storeUnavailable",
};

function Editor({
  t,
  item,
  rules,
  run,
  done,
}: Screen & {
  item?: Thing;
  rules: Rules;
  run: Run;
  done: (id: string) => void;
}) {
  const [draft, edit] = useState({
    title: item?.title ?? "",
    category: item?.category ?? rules.categories[0],
    condition: item?.condition ?? rules.conditions[0],
    body: item?.body ?? "",
  });
  const [file, select] = useState<File>();
  const [sending, send] = useState(false);
  const [refused, refuse] = useState(false);
  const category = (
    <Names
      t={t}
      label="category"
      names={rules.categories}
      value={draft.category}
      change={(category) => edit({ ...draft, category })}
    />
  );
  // One ID for the photo and the object, kept until the offer is accepted.
  const id = useRef(crypto.randomUUID() as string);
  const uploaded = useRef(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const target = item?.id ?? id.current;
        send(true);
        const sent = await run(async () => {
          if (!item) {
            let stage = "photoDecode";
            try {
              await sendPhoto([file!], target, uploaded.current, (next) => {
                if (next === "photoVerify") uploaded.current = true;
                stage = next;
              });
            } catch (error) {
              const reason = (error as Error)?.message;
              throw Error(problems[reason] ? reason : stage);
            }
          }
          return must(
            sb.rpc("save_object", {
              c: C,
              object_id: target,
              expected: item?.revision ?? 0,
              entry: {
                ...draft,
                // A new offer has one text. Its first line is the name.
                title: item ? draft.title.trim() : heading(draft.body),
                body: item
                  ? draft.body.trim()
                  : below(heading(draft.body), draft.body.trim()),
              },
            }),
          );
        });
        send(false);
        if (sent) done(target);
      }}
    >
      {item && (
        <label>
          {t("title")}
          <input
            dir="auto"
            required
            maxLength={120}
            value={draft.title}
            onChange={(e) => edit({ ...draft, title: e.target.value })}
          />
        </label>
      )}
      <label>
        {t(item ? "forumText" : "giveWhat")}
        <textarea
          dir="auto"
          rows={2}
          maxLength={2000}
          value={draft.body}
          onChange={(e) => edit({ ...draft, body: e.target.value })}
        />
      </label>
      <Names
        t={t}
        label="storeCondition"
        names={rules.conditions}
        value={draft.condition}
        change={(condition) => edit({ ...draft, condition })}
      />
      {item ? (
        category
      ) : (
        <>
          <PhotoPicker
            t={t}
            label="storePhoto"
            file={file}
            choose={(next) => {
              select(next);
              refuse(false);
              id.current = crypto.randomUUID();
              uploaded.current = false;
            }}
            refuse={() => refuse(true)}
          />
          {refused && <p role="alert">{t("photoInput")}</p>}
          <More t={t}>{category}</More>
        </>
      )}
      {sending && !item && <p role="status">{t("photoSending")}</p>}
      <button
        className="primary"
        disabled={item ? !draft.title.trim() : !draft.body.trim() || !file}
      >
        {t(item ? "forumSave" : "send")}
      </button>
    </form>
  );
}

function List({
  t,
  items,
  open,
}: Screen & { items: Thing[]; open: (id: string) => void }) {
  const lang = t("languageCode") as Language;
  return (
    <ul className="thumbs">
      {items.map((x) => (
        <li key={x.id}>
          <button type="button" onClick={() => open(x.id)}>
            <Thumb path={x.photo} name="" />
            <strong>
              <bdi>{x.title}</bdi>
            </strong>
            <span>
              {t("object-" + x.state)}
              {(x.late || x.request?.late) && (
                <>
                  {" "}
                  · <b>{t("storeLate")}</b>
                </>
              )}
            </span>
            <span>
              {x.holder ? (
                <bdi>{x.holder}</bdi>
              ) : (
                <bdi>{x.condition[lang]}</bdi>
              )}
              {!!x.waiting && (
                <>
                  {" "}
                  · {t("storeLine")} {x.waiting}
                </>
              )}
            </span>
            {x.back_at && (
              <span>
                {t("storeUntil")} <When t={t} at={x.back_at} />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Ask({
  t,
  item,
  rules,
  run,
}: Screen & { item: Thing; rules: Rules; run: Run }) {
  const kinds: Kind[] =
    rules.uses === "both" ? ["borrow", "keep"] : [rules.uses];
  const [kind, choose] = useState(kinds[0]);
  const [days, count] = useState(String(Math.min(7, rules.days)));
  const [note, write] = useState("");
  const id = useRef(crypto.randomUUID() as string);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await run(() =>
          must(
            sb.rpc("request_object", {
              p: item.id,
              request_id: id.current,
              want: kind,
              for_days: kind === "borrow" ? Number(days) : null,
              explain: note.trim() || null,
            }),
          ),
        );
      }}
    >
      <strong>{t("storeWant")}</strong>
      {item.state === "out" && <p>{t("storeLineNote")}</p>}
      {kinds.length > 1 && (
        <label>
          {t("storeHow")}
          <select value={kind} onChange={(e) => choose(e.target.value as Kind)}>
            {kinds.map((x) => (
              <option key={x} value={x}>
                {t(x === "borrow" ? "storeBorrow" : "storeKeep")}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === "borrow" && (
        <label>
          {t("storeDays")}
          <input
            type="number"
            required
            min={1}
            max={rules.days}
            step={1}
            value={days}
            onChange={(e) => count(e.target.value)}
          />
        </label>
      )}
      <label>
        {t("storeNote")}
        <textarea
          dir="auto"
          maxLength={1000}
          value={note}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button className="primary">{t("storeAsk")}</button>
    </form>
  );
}

/** Founder decisions. A reason is needed unless the decision only moves an object on. */
function Decisions({
  t,
  rpc,
  id,
  choices,
  run,
}: Screen & {
  rpc: "decide_object" | "decide_request";
  id: string;
  choices: [decision: string, label: string][];
  run: Run;
}) {
  return choices.map(([decision, label]) => {
    const plain = ["receive", "approve", "return"].includes(decision);
    return (
      <button
        key={decision}
        type="button"
        className={
          plain ? "primary" : decision === "restore" ? undefined : "danger"
        }
        onClick={() => {
          const why = plain ? null : prompt(t("explainDecision"));
          if (plain ? confirm(t("sure")) : why?.trim())
            void run(() => must(sb.rpc(rpc, { p: id, decision, why })));
        }}
      >
        {t(label)}
      </button>
    );
  });
}

function History({ t, item, run }: Screen & { item: Thing; run: Run }) {
  return (
    <section>
      <h4>{t("storeHistory")}</h4>
      {item.history!.map((x) => (
        <article className="card" key={x.id}>
          <strong>
            <bdi>{x.name}</bdi> ·{" "}
            {t(x.kind === "borrow" ? "storeBorrow" : "storeKeep")}
            {x.days && <> · {x.days}</>} · {t("request-" + x.state)}
            {x.late && <> · {t("storeLate")}</>}
          </strong>
          <p className="byline">
            {[
              x.asked_at,
              x.handed_at,
              x.state === "out" ? x.due_at : x.closed_at,
            ]
              .filter((at) => !!at)
              .map((at, i) => (
                <When key={i} t={t} at={at!} />
              ))}
          </p>
          {x.note && <p dir="auto">{x.note}</p>}
          {x.reason && <p dir="auto">{x.reason}</p>}
          <div className="row">
            <Decisions
              t={t}
              rpc="decide_request"
              id={x.id}
              run={run}
              choices={
                x.state === "waiting"
                  ? [
                      ...(item.state === "available"
                        ? ([["approve", "storeApprove"]] as [string, string][])
                        : []),
                      ["decline", "forumDecline"],
                    ]
                  : x.state === "out"
                    ? [
                        ["return", "storeReturn"],
                        ["lost", "storeLost"],
                      ]
                    : []
              }
            />
          </div>
        </article>
      ))}
    </section>
  );
}

function Details({
  t,
  item,
  data,
  admin,
  run,
  visit,
}: Screen & {
  item: Thing;
  data: Overview;
  admin: boolean;
  run: Run;
  visit: PartProps["visit"];
}) {
  const lang = t("languageCode") as Language;
  const [editing, edit] = useState(false);
  const { rules, can } = data;
  const { request } = item;
  const active = !!request && ["waiting", "out"].includes(request.state);
  const inStore = ["available", "out"].includes(item.state);
  const free = item.state === "available" && !item.waiting;
  return (
    <article className="stage item" id={"object-" + item.id}>
      <h3>
        <bdi>{item.title}</bdi>
      </h3>
      <div className="photo">
        <Thumb path={item.photo} name={item.title} />
      </div>
      <p className="byline">
        <strong>{t("object-" + item.state)}</strong>
        <bdi>{item.condition[lang]}</bdi>
        <bdi>{item.category[lang]}</bdi>
        <bdi>{item.author}</bdi>
        {item.edited_at && <span>{t("forumEdited")}</span>}
      </p>
      {item.reason && <p dir="auto">{item.reason}</p>}
      {editing ? (
        <Editor
          t={t}
          item={item}
          rules={rules}
          run={run}
          done={() => edit(false)}
        />
      ) : (
        item.body && (
          <p className="body" dir="auto">
            {item.body}
          </p>
        )
      )}
      {item.back_at && (
        <p>
          {t("storeUntil")} <When t={t} at={item.back_at} />
          {!!item.waiting && (
            <>
              {" "}
              · {t("storeLine")} {item.waiting}
            </>
          )}
        </p>
      )}
      {request?.state === "waiting" && (
        <>
          <p>
            <strong>
              {t("storeWaiting")} {request.line}
            </strong>
          </p>
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm(t("sure")))
                void run(() =>
                  must(sb.rpc("cancel_request", { p: request.id })),
                );
            }}
          >
            {t("storeCancel")}
          </button>
        </>
      )}
      {request?.state === "out" && (
        <p>
          <strong>
            {t("storeMine")} <When t={t} at={request.due_at!} />
            {request.late && <> · {t("storeLate")}</>}
          </strong>
        </p>
      )}
      {request?.state === "kept" && (
        <p>
          <strong>{t("storeKept")}</strong>
        </p>
      )}
      {request?.state === "declined" && (
        <p dir="auto">
          {t("storeRefused")}
          {request.reason && <> · {request.reason}</>}
        </p>
      )}
      {inStore &&
        !active &&
        can.request &&
        (free || rules.line ? (
          <Ask t={t} item={item} rules={rules} run={run} />
        ) : (
          <p>{t("storeTaken")}</p>
        ))}
      <div className="row">
        {(item.topic || inStore) && (
          <button
            type="button"
            onClick={() =>
              visit(
                "forum",
                item.topic
                  ? { id: item.topic }
                  : {
                      about: { area: "reuse", id: item.id, title: item.title },
                    },
              )
            }
          >
            {t(item.topic ? "openDiscussion" : "startDiscussion")}
          </button>
        )}
        {((admin && (inStore || item.state === "offered")) ||
          (item.mine && item.state === "offered")) && (
          <button type="button" onClick={() => edit(!editing)}>
            {t(editing ? "cancel" : "forumEdit")}
          </button>
        )}
        {admin ? (
          <Decisions
            t={t}
            rpc="decide_object"
            id={item.id}
            run={run}
            choices={
              item.state === "offered"
                ? [
                    ["receive", "storeReceive"],
                    ["decline", "forumDecline"],
                  ]
                : item.state === "available"
                  ? [["retire", "storeRetire"]]
                  : item.state === "retired"
                    ? [["restore", "storeRestore"]]
                    : []
            }
          />
        ) : (
          item.mine &&
          item.state === "offered" && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  confirm(t("sure")) &&
                  (await run(() =>
                    must(sb.rpc("withdraw_object", { p: item.id })),
                  ))
                )
                  visit("reuse", {});
              }}
            >
              {t("libraryWithdraw")}
            </button>
          )
        )}
      </div>
      {admin && !!item.history?.length && (
        <History t={t} item={item} run={run} />
      )}
    </article>
  );
}

export default function Store({ t, admin, target, visit, propose }: PartProps) {
  const [data, show] = useState<Overview>();
  const [queue, wait] = useState<Queue>();
  const [item, read] = useState<Thing>();
  const [filter, choose] = useState<Copy>();
  const [words, search] = useState("");
  const [closed, look] = useState(false);
  const [more, extend] = useState(false);
  const turn = useRef(0);
  const { busy, working, message, failed, fail, done, run } = useRun(
    load,
    problems,
  );
  const key = JSON.stringify([target.id, filter, words, closed]);
  const open = (id: string) => visit("reuse", { id });

  const loadList = (last?: Thing): Promise<Overview> =>
    must(
      sb.rpc("read_store", {
        c: C,
        label: filter ?? null,
        words: words || null,
        closed,
        before_at: last?.at ?? null,
        before_id: last?.id ?? null,
      }),
    );
  async function load() {
    const current = ++turn.current;
    try {
      const value = await loadList();
      const waiting = admin
        ? await must(sb.rpc("store_queue", { c: C }))
        : undefined;
      if (current !== turn.current) return;
      show({ ...value, objects: value.objects.slice(0, page) });
      extend(value.objects.length > page);
      wait(waiting);
      const found = target.id
        ? await must(sb.rpc("read_object", { p: target.id })).catch(() => null)
        : undefined;
      if (current !== turn.current) return;
      read(found ?? undefined);
      fail(found === null ? "storeUnavailable" : "");
    } catch {
      if (current !== turn.current) return;
      read(undefined);
      fail("error");
    }
  }
  useEffect(() => {
    if (item && item.id !== target.id) read(undefined);
    void load();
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
      const value = await loadList(data!.objects.at(-1));
      if (current !== turn.current) return;
      show({
        ...data!,
        objects: [...data!.objects, ...value.objects.slice(0, page)],
      });
      extend(value.objects.length > page);
    } catch {
      fail("error");
    } finally {
      working(false);
    }
  }
  if (!data)
    return (
      <section className="store">
        <h2>{t("reuse")}</h2>
        {failed && (
          <>
            <p role="alert">{t(failed)}</p>
            <button onClick={load}>{t("refreshNotices")}</button>
          </>
        )}
      </section>
    );
  const { rules, can } = data;
  const waiting = (
    [
      ["storeOffers", queue?.offers],
      ["storeRequests", queue?.requests],
      ["storeLoans", queue?.loans],
    ] as const
  ).filter(([, rows]) => rows?.length);
  return (
    <section className="store">
      <h2>{t("reuse")}</h2>
      <fieldset disabled={busy}>
        <button
          className="refresh"
          onClick={target.id ? () => visit("reuse", {}) : load}
        >
          {t(target.id ? "storeBack" : "refreshNotices")}
        </button>
        {!rules.enabled && <p>{t("reuseOff")}</p>}
        {failed && <p role="alert">{t(failed)}</p>}
        <p role="status">{message && t(message)}</p>
        {target.id ? (
          item && (
            <Details
              // A new request or revision starts from fresh fields.
              key={item.id + item.revision + (item.request?.id ?? "")}
              t={t}
              item={item}
              data={data}
              admin={admin}
              run={run}
              visit={visit}
            />
          )
        ) : (
          <>
            {admin && (
              <>
                {waiting.map(([label, rows]) => (
                  <section className="forumQueue" key={label}>
                    <h3>
                      {t(label)} · {rows!.length}
                    </h3>
                    <List t={t} items={rows!} open={open} />
                  </section>
                ))}
              </>
            )}
            <div className="proposals">
              {can.offer && (
                <div className="compose">
                  <h3>{t("giveObject")}</h3>
                  <Editor t={t} rules={rules} run={run} done={open} />
                  {!admin && <p className="hint">{t("storeNewNote")}</p>}
                </div>
              )}
              {rules.enabled && !can.offer && !can.request && (
                <p>{t("storeCannot")}</p>
              )}
              <div className="stage">
                {!!data.own.length && (
                  <>
                    <h3>{t("storeOwn")}</h3>
                    <List t={t} items={data.own} open={open} />
                  </>
                )}
                <h3>{t(closed ? "storePast" : "storeAll")}</h3>
                <Finder
                  t={t}
                  categories={rules.categories}
                  filter={filter}
                  choose={choose}
                  search={search}
                />
                {admin && (
                  <label>
                    <input
                      type="checkbox"
                      checked={closed}
                      onChange={() => look(!closed)}
                    />
                    {t("storePast")}
                  </label>
                )}
                {data.objects.length ? (
                  <List t={t} items={data.objects} open={open} />
                ) : (
                  <p>{t("storeNone")}</p>
                )}
                {more && <button onClick={next}>{t("more")}</button>}
              </div>
            </div>
            {rules.enabled && (
              <More t={t}>
                <RuleList
                  t={t}
                  area="reuse"
                  rules={rules}
                  propose={
                    propose &&
                    (() =>
                      propose({
                        title: "",
                        category: t("reuseRules"),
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
                area="reuse"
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
