import { governanceApi } from "./governance.mjs";
import { notify } from "./notifications.mjs";
import { people } from "./seed.mjs";
import { balanceUnits } from "./wallet.mjs";

// Simulated only. The real checks are in supabase/migrations/0055_forum.sql.
const defaults = {
  enabled: true,
  start: "members",
  reply: "members",
  minimum: 0,
  review: "none",
  topics: 5,
  replies: 50,
  categories: [
    { he: "כללי", en: "General" },
    { he: "אנרגיה", en: "Energy" },
    { he: "רעיונות להחלטה", en: "Ideas for a decision" },
  ],
};
const founderId = people[0].id;
const open = ["published", "voting", "closed"];
const same = (a, b) => a?.he === b?.he && a?.en === b?.en;

function forum(state) {
  const at = "2026-12-20T09:00:00.000Z";
  const post = (id, author, fields) => ({
    id: "f1000000-0000-4000-8000-00000000000" + id,
    author,
    topic: null,
    state: "visible",
    closed: false,
    created_at: at,
    published_at: at,
    ...fields,
  });
  return (state.forum ??= {
    rules: [],
    reports: [],
    links: {
      "e1000000-0000-4000-8000-000000000002":
        "f1000000-0000-4000-8000-000000000001",
    },
    posts: [
      post(1, "lior", {
        title:
          "איפה למקם את מתלה הייבוש? / Where should the drying rack stand?",
        category: defaults.categories[2],
        body: "הפינה המזרחית של הגינה מקבלת שמש עד הצהריים.\nThe east corner gets sun until noon.",
      }),
      post(2, "yael", {
        topic: "f1000000-0000-4000-8000-000000000001",
        body: "כדאי להשאיר מעבר לעגלות / Leave room for prams",
        created_at: "2026-12-20T10:00:00.000Z",
        published_at: "2026-12-20T10:00:00.000Z",
      }),
      post(3, "maya", {
        title:
          "טיפים לקריאת מונה החשמל / Tips for reading the electricity meter",
        category: defaults.categories[1],
        body: "אני רושמת את הקריאה באותה שעה בכל יום.\nI note the reading at the same time each day.",
      }),
    ],
  });
}

function validRules(d) {
  const who = ["members", "threshold", "founder"];
  const count = (n) => Number.isInteger(n) && n >= 1 && n <= 1000;
  const copy = (x, max) =>
    ["he", "en"].every(
      (l) => typeof x?.[l] === "string" && x[l].trim() && x[l].length <= max,
    );
  return (
    typeof d?.enabled === "boolean" &&
    who.includes(d.start) &&
    who.includes(d.reply) &&
    d.minimum >= 0 &&
    ["none", "topics", "all"].includes(d.review) &&
    count(d.topics) &&
    count(d.replies) &&
    d.categories?.length >= 1 &&
    d.categories.length <= 20 &&
    d.categories.every((x) => copy(x, 60)) &&
    (!d.guide || copy(d.guide, 1000))
  );
}

export function forumApi(args) {
  const { path, method, person, body, state, json, save } = args;
  const endpoint = path.split("/").at(-1);
  if (path === "/rest/v1/community_rules" && method === "GET")
    return json(person ? forum(state).rules : []);
  const names = [
    "read_forum",
    "read_topic",
    "forum_queue",
    "forum_events",
    "proposal_topics",
    "submit_post",
    "edit_post",
    "remove_post",
    "report_post",
    "moderate_post",
    "propose_from_topic",
    "set_rules",
  ];
  if (
    method !== "POST" ||
    path !== "/rest/v1/rpc/" + endpoint ||
    !names.includes(endpoint)
  )
    return false;
  const data = forum(state);
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return reject("membership required");
  const founder = person.role === "founder";
  const { version, data: rules } = data.rules[0] ?? {
    version: 0,
    data: defaults,
  };
  const now = new Date().toISOString();
  const commit = (value = null) => {
    save(state);
    return json(value);
  };
  const find = (id) => data.posts.find((p) => p.id === id);
  const repliesTo = (id) => data.posts.filter((p) => p.topic === id);
  const openTo = (p) =>
    p.state === "removed"
      ? repliesTo(p.id).some((r) => r.state === "visible")
      : p.state === "visible" || p.author === person.id || founder;
  const can = (op) =>
    rules.enabled &&
    (founder ||
      rules[op] === "members" ||
      (rules[op] === "threshold" &&
        balanceUnits(state, person) / 1000 >= rules.minimum));
  const view = (p) => {
    const { id, topic, closed, created_at } = p;
    const base = {
      id,
      topic: topic ?? undefined,
      state: p.state,
      closed,
      created_at,
    };
    if (p.state !== "visible" && p.author !== person.id && !founder)
      return base;
    return {
      ...base,
      title: p.title,
      category: p.category,
      body: p.body,
      edited_at: p.edited_at,
      mine: p.author === person.id,
      author: people.find((x) => x.id === p.author).profile.display_name,
      founder: p.author === founderId,
      reason:
        p.closed || p.author === person.id || founder
          ? (p.reason ?? undefined)
          : undefined,
    };
  };
  const proposals = () => state.governance?.proposals ?? [];
  const seen = (q) =>
    q &&
    (founder
      ? q.state !== "draft" || q.author === person.id
      : q.author === person.id || open.includes(q.state));
  // The demo creates its proposals on first use.
  governanceApi({
    ...args,
    method: "GET",
    path: "/rest/v1/proposals",
    json: () => true,
  });

  if (endpoint === "read_forum") {
    const rows = data.posts
      .filter(
        (p) =>
          !p.topic &&
          openTo(p) &&
          (!body.label || same(p.category, body.label)),
      )
      .map((p) => {
        const visible = repliesTo(p.id).filter((r) => r.state === "visible");
        const active_at = [
          p.published_at ?? p.created_at,
          ...visible.map((r) => r.published_at),
        ]
          .sort()
          .at(-1);
        return { ...view(p), replies: visible.length, active_at };
      })
      .sort((a, b) => (b.active_at + b.id).localeCompare(a.active_at + a.id))
      .filter(
        (x) =>
          !body.before_at ||
          x.active_at + x.id < body.before_at + body.before_id,
      );
    return json({
      version,
      rules,
      can: { start: can("start"), reply: can("reply") },
      topics: rules.enabled || founder ? rows.slice(0, 21) : [],
    });
  }
  if (endpoint === "read_topic") {
    const head = find(body.p);
    if (!head || head.topic || !openTo(head) || !(rules.enabled || founder))
      return reject("unavailable");
    return json({
      ...view(head),
      posts: repliesTo(head.id)
        .filter(
          (p) =>
            founder ||
            p.author === person.id ||
            ["visible", "hidden", "removed"].includes(p.state),
        )
        .sort((a, b) =>
          (a.created_at + a.id).localeCompare(b.created_at + b.id),
        )
        .filter(
          (p) =>
            !body.after_at ||
            p.created_at + p.id > body.after_at + body.after_id,
        )
        .slice(0, 51)
        .map(view),
      proposals: proposals()
        .filter((q) => data.links[q.id] === head.id && seen(q))
        .map(({ id, title, state }) => ({ id, title, state })),
    });
  }
  if (endpoint === "forum_queue") {
    if (!founder) return reject("founder with MFA required");
    return json(
      data.posts
        .map((p) => ({
          ...view(p),
          heading: p.title ?? find(p.topic).title,
          reports: data.reports.filter((r) => r.post === p.id && !r.decided_at),
        }))
        .filter((p) => p.state === "pending" || p.reports.length),
    );
  }
  if (endpoint === "forum_events")
    return json(
      data.posts.flatMap((p) => {
        const head = p.topic ? find(p.topic) : p;
        const place = { topic: head.id, title: head.title };
        return [
          ...(p.topic &&
          head.author === person.id &&
          p.author !== person.id &&
          p.state === "visible"
            ? [{ ...place, kind: "forumReply", at: p.published_at }]
            : []),
          ...(p.author === person.id && p.decided_at
            ? [{ ...place, kind: "forumDecision", at: p.decided_at }]
            : []),
        ];
      }),
    );
  if (endpoint === "proposal_topics")
    return json(
      Object.fromEntries(
        Object.entries(data.links).filter(
          ([q, id]) =>
            (rules.enabled || founder) &&
            !["declined", "removed"].includes(find(id).state) &&
            openTo(find(id)) &&
            seen(proposals().find((x) => x.id === q)),
        ),
      ),
    );
  if (endpoint === "set_rules") {
    if (!founder) return reject("founder with MFA required");
    if (body.expected !== version) return reject("stale rules");
    if (body.kind !== "forum" || !validRules(body.rules))
      return reject("invalid rules");
    if (body.decided && !proposals().find((q) => q.id === body.decided)?.passed)
      return reject("approved decision required");
    data.rules.unshift({
      area: "forum",
      version: version + 1,
      data: body.rules,
      decision: body.decided ?? null,
      created_at: now,
    });
    return commit(version + 1);
  }
  const published = (p) => {
    const head = p.topic && find(p.topic);
    if (head && head.author !== p.author)
      notify(state, head.author, "forumReply", p.id, p.published_at);
  };
  const text = (value, max) =>
    typeof value === "string" && value.trim() && value.length <= max;
  const waits = (topic) =>
    !founder &&
    (rules.review === "all" || (rules.review === "topics" && topic));
  if (endpoint === "submit_post") {
    const { post_id, parent, heading, category, content, about } = body;
    if (find(post_id)) return json(find(post_id).state);
    if (!can(parent ? "reply" : "start")) return reject("not allowed");
    if (!text(content, 4000) || (!parent && !text(heading, 120)))
      return reject("invalid text");
    if (parent && (find(parent)?.state !== "visible" || find(parent).closed))
      return reject("topic closed");
    if (!parent && !rules.categories.some((x) => same(x, category)))
      return reject("unknown category");
    const today = data.posts.filter(
      (p) =>
        p.author === person.id &&
        !p.topic === !parent &&
        p.created_at.slice(0, 10) === now.slice(0, 10),
    );
    if (!founder && today.length >= rules[parent ? "replies" : "topics"])
      return reject("daily forum limit");
    if (about) {
      if (!open.includes(proposals().find((q) => q.id === about)?.state))
        return reject("proposal unavailable");
      const prior = data.links[about] && find(data.links[about]);
      if (prior && !["declined", "removed"].includes(prior.state))
        return reject("discussion exists");
      data.links[about] = post_id;
    }
    const pending = waits(!parent);
    const post = {
      id: post_id,
      author: person.id,
      topic: parent ?? null,
      title: heading ?? undefined,
      category: category ?? undefined,
      body: content,
      state: pending ? "pending" : "visible",
      closed: false,
      created_at: now,
      published_at: pending ? undefined : now,
    };
    data.posts.push(post);
    if (pending) notify(state, founderId, "forumPending", post_id, now);
    else published(post);
    return commit(post.state);
  }
  if (endpoint === "propose_from_topic") {
    if (find(body.source)?.state !== "visible")
      return reject("topic unavailable");
    const linked = data.links[body.proposal_id];
    if (linked && linked !== body.source) return reject("discussion exists");
    data.links[body.proposal_id] = body.source;
    return governanceApi({ ...args, path: "/rest/v1/rpc/propose" });
  }
  const post = find(body.p);
  if (!post) return reject("unavailable");
  const mine = post.author === person.id;
  if (endpoint === "edit_post") {
    if (!mine) return reject("unavailable");
    if (
      !["pending", "visible"].includes(post.state) ||
      post.closed ||
      !can(post.topic ? "reply" : "start")
    )
      return reject("post locked");
    if (!text(body.content, 4000) || (!post.topic && !text(body.heading, 120)))
      return reject("invalid text");
    const before = post.state;
    Object.assign(post, {
      body: body.content,
      edited_at: now,
      ...(!post.topic && { title: body.heading, category: body.label }),
      state: before === "pending" || waits(!post.topic) ? "pending" : "visible",
    });
    if (post.state === "pending" && before !== "pending")
      notify(state, founderId, "forumPending", post.id + now, now);
    return commit(post.state);
  }
  if (endpoint === "remove_post") {
    if (!mine || !["pending", "visible"].includes(post.state))
      return reject("unavailable");
    post.state = "removed";
    return commit();
  }
  if (endpoint === "report_post") {
    if (mine || post.state !== "visible" || !text(body.explanation, 1000))
      return reject("unavailable");
    if (
      data.reports.some(
        (r) => r.post === post.id && r.by === person.id && !r.decided_at,
      )
    )
      return reject("duplicate report");
    data.reports.push({
      id: crypto.randomUUID(),
      post: post.id,
      by: person.id,
      reporter: person.profile.display_name,
      details: body.explanation,
      seen: [post.title, post.body].filter(Boolean).join("\n"),
      created_at: now,
    });
    notify(state, founderId, "forumReport", post.id + person.id + now, now);
    return commit();
  }
  // moderate_post
  if (!founder) return reject("unavailable");
  const { decision, why } = body;
  const waiting = data.reports.filter(
    (r) => r.post === post.id && !r.decided_at,
  );
  const allowed = {
    approve: post.state === "pending",
    decline: post.state === "pending",
    hide: post.state === "visible",
    restore: post.state === "hidden",
    close: !post.topic && post.state === "visible" && !post.closed,
    reopen: post.closed,
    keep: waiting.length > 0,
  };
  if (!allowed[decision]) return reject("invalid decision");
  if (!["approve", "reopen"].includes(decision) && !why?.trim())
    return reject("reason required");
  if (decision !== "keep") {
    post.state =
      {
        approve: "visible",
        restore: "visible",
        decline: "declined",
        hide: "hidden",
      }[decision] ?? post.state;
    if (decision === "close") post.closed = true;
    if (decision === "reopen") post.closed = false;
    post.reason = why;
    post.decided_at = now;
    if (post.author !== founderId)
      notify(state, post.author, "forumDecision", post.id + now, now);
    if (decision === "approve" && !post.published_at) {
      post.published_at = now;
      published(post);
    }
  }
  if (["hide", "keep"].includes(decision))
    for (const r of waiting) {
      r.decided_at = now;
      notify(state, r.by, "forumReviewed", r.id, now);
    }
  return commit();
}
