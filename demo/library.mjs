import { forum, forumApi } from "./forum.mjs";
import { notify } from "./notifications.mjs";
import { rulesFor, ruleAreas } from "./rules.mjs";
import { people } from "./seed.mjs";
import { balanceUnits } from "./wallet.mjs";

// Simulated only. The real checks are in supabase/migrations/0056_knowledge.sql.
const founderId = people[0].id;
const day = 86400000;
const { categories, types } = ruleAreas.knowledge.defaults;
const same = (a, b) => a?.he === b?.he && a?.en === b?.en;
const name = (id) => people.find((x) => x.id === id).profile.display_name;

function library(state) {
  if (state.library) return state.library;
  const at = "2026-12-21T09:00:00.000Z";
  const item = (id, author, fields) => ({
    id: "b1000000-0000-4000-8000-00000000000" + id,
    author,
    revision: 1,
    workshop: false,
    state: "visible",
    created_at: at,
    published_at: at,
    ...fields,
  });
  const starts = Math.ceil((Date.now() + 6 * day) / day) * day;
  return (state.library = {
    topics: {},
    signups: [
      {
        item: "b1000000-0000-4000-8000-000000000002",
        profile: "yael",
        status: "registered",
        queued_at: at,
      },
    ],
    items: [
      item(1, "maya", {
        title: "איך לקרוא מונה חשמל / How to read an electricity meter",
        category: categories[1],
        type: types[1],
        body: "רושמים את המספר באותה שעה בכל יום ומחסרים.\nNote the number at the same hour each day and subtract.",
      }),
      item(2, "noa", {
        workshop: true,
        title: "ערב תיקון מנורות / Lamp repair evening",
        category: categories[2],
        body: "מביאים מנורה אחת מהבית.\nBring one lamp from home.",
        starts_at: new Date(starts + 16 * 3600000).toISOString(),
        ends_at: new Date(starts + 18 * 3600000).toISOString(),
        place: "חדר הגינה / Garden room",
        seats: 2,
        minimum: 0,
        meeting: "הכניסה מהשער הצדדי / Enter by the side gate",
      }),
    ],
  });
}

export function libraryApi(args) {
  const { path, method, query, person, body, state, json, save } = args;
  if (path === "/rest/v1/rule_areas" && method === "GET")
    return json(person ? ruleAreas[query.get("area")?.slice(3)] : null);
  const endpoint = path.split("/").at(-1);
  const names = [
    "read_library",
    "read_item",
    "library_queue",
    "library_events",
    "save_item",
    "withdraw_item",
    "decide_item",
    "join_workshop",
    "discuss_record",
    "topic_source",
  ];
  if (
    method !== "POST" ||
    path !== "/rest/v1/rpc/" + endpoint ||
    !names.includes(endpoint)
  )
    return false;
  const data = library(state);
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return reject("membership required");
  const founder = person.role === "founder";
  const { version, data: rules } = rulesFor(forum(state).rules, "knowledge");
  const now = new Date().toISOString();
  const commit = (value = null) => {
    save(state);
    return json(value);
  };
  const find = (id) => data.items.find((x) => x.id === id);
  const line = (id, status) =>
    data.signups
      .filter((s) => s.item === id && s.status === status)
      .sort((a, b) => a.queued_at.localeCompare(b.queued_at));
  const own = (id) =>
    data.signups.find((s) => s.item === id && s.profile === person.id);
  const over = (x) => x.workshop && x.starts_at <= now;
  const openTo = (x) =>
    founder
      ? x.state !== "removed"
      : rules.enabled &&
        (["visible", "cancelled"].includes(x.state) ||
          (x.author === person.id && x.state !== "removed"));
  const balance = (minimum) => balanceUnits(state, person) / 1000 >= minimum;
  const can = (op) =>
    rules.enabled &&
    (founder ||
      rules[op] === "members" ||
      (rules[op] === "threshold" && balance(rules.minimum)));
  const view = (x, whole) => {
    const { body, link, meeting, created_at, decided_at, changed_at, ...rest } =
      x;
    const status = own(x.id)?.status;
    const part =
      x.author === person.id ||
      founder ||
      (x.state === "visible" && status === "registered");
    return {
      ...rest,
      at: x.published_at ?? created_at,
      mine: x.author === person.id,
      author: name(x.author),
      status: status === "cancelled" ? undefined : status,
      ...(whole && { body, link: link || undefined }),
      ...(x.workshop && {
        registered: line(x.id, "registered").length,
        waiting: line(x.id, "waiting").length,
        over: over(x),
        has_meeting: !!meeting,
        meeting: (whole && part && meeting) || undefined,
      }),
    };
  };
  const tell = (x, kind) => {
    for (const s of [...line(x.id, "registered"), ...line(x.id, "waiting")])
      if (s.profile !== person.id) notify(state, s.profile, kind, x.id + now, now);
  };
  const fill = (x) => {
    while (
      x.state === "visible" &&
      !over(x) &&
      line(x.id, "waiting").length &&
      (!x.seats || line(x.id, "registered").length < x.seats)
    ) {
      const next = line(x.id, "waiting")[0];
      Object.assign(next, { status: "registered", changed_at: now });
      notify(state, next.profile, "workshopSeat", x.id + now, now);
    }
  };

  if (endpoint === "read_library") {
    const q = (body.words ?? "").trim().toLowerCase();
    const rows = data.items.filter(
      (x) =>
        openTo(x) &&
        (!body.label || same(x.category, body.label)) &&
        (x.title + "\n" + x.body).toLowerCase().includes(q),
    );
    return json({
      version,
      rules,
      can: { suggest: can("suggest"), host: can("host") },
      pages: rows
        .filter((x) => !x.workshop)
        .map((x) => view(x))
        .sort((a, b) => (b.at + b.id).localeCompare(a.at + a.id))
        .filter(
          (x) =>
            !body.before_at || x.at + x.id < body.before_at + body.before_id,
        )
        .slice(0, 21),
      workshops: body.before_at
        ? []
        : rows
            .filter((x) => x.workshop)
            .map((x) => view(x))
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    });
  }
  if (endpoint === "library_queue")
    return founder
      ? json(data.items.filter((x) => x.state === "pending").map((x) => view(x)))
      : reject("founder with MFA required");
  if (endpoint === "library_events")
    return json(
      data.items.filter(openTo).flatMap((x) => {
        const mine = own(x.id);
        const event = (kind, at) => ({ kind, at, item: x.id, title: x.title });
        return [
          ...(x.author === person.id && x.decided_at
            ? [event("libraryDecision", x.decided_at)]
            : []),
          ...(mine?.status === "registered" && mine.changed_at
            ? [event("workshopSeat", mine.changed_at)]
            : []),
          ...(mine && mine.status !== "cancelled" && x.changed_at
            ? [
                event(
                  x.state === "cancelled" ? "workshopCancelled" : "workshopChanged",
                  x.changed_at,
                ),
              ]
            : []),
        ];
      }),
    );
  if (endpoint === "topic_source")
    return json(
      Object.entries(data.topics)
        .filter(([id, topic]) => topic === body.p && openTo(find(id)))
        .map(([id]) => ({ area: "knowledge", id, title: find(id).title })),
    );
  if (endpoint === "discuss_record") {
    const x = find(body.record_id);
    if (!x || !openTo(x) || !["visible", "cancelled"].includes(x.state))
      return reject("unavailable");
    if (data.topics[x.id]) return reject("discussion exists");
    return forumApi({
      ...args,
      path: "/rest/v1/rpc/submit_post",
      body: { ...body, parent: null, about: null },
      json: (value, status) => {
        if (!status) {
          data.topics[x.id] = body.post_id;
          save(state);
        }
        return json(value, status);
      },
    });
  }
  if (endpoint === "save_item") {
    const { item_id, expected, entry } = body;
    const x = find(item_id);
    if (x && !founder && x.author !== person.id) return reject("unavailable");
    if ((x?.revision ?? 0) !== expected) return reject("stale item");
    if (
      x &&
      (["removed", "cancelled", "declined"].includes(x.state) ||
        (!founder && (x.state === "hidden" || (x.state === "visible" && rules.review))))
    )
      return reject("item locked");
    if (!can(entry.workshop ? "host" : "suggest")) return reject("not allowed");
    const today = data.items.filter(
      (i) =>
        i.author === person.id &&
        i.created_at.slice(0, 10) === now.slice(0, 10),
    );
    if (!x && !founder && today.length >= rules.daily)
      return reject("daily library limit");
    if (!entry.title?.trim() || !entry.body?.trim()) return reject("invalid item");
    if (entry.workshop && entry.starts_at !== x?.starts_at && !(entry.starts_at > now))
      return reject("future date required");
    const fields = Object.fromEntries(
      Object.entries(entry).map(([k, v]) => [k, v === null || v === "" ? undefined : v]),
    );
    if (x) {
      const moved =
        x.workshop &&
        ["starts_at", "ends_at", "place", "meeting"].some((k) => x[k] !== fields[k]);
      Object.assign(x, fields, { revision: x.revision + 1, edited_at: now });
      if (moved) {
        x.changed_at = now;
        if (x.state === "visible") tell(x, "workshopChanged");
      }
      if (x.workshop) fill(x);
      return commit(x.state);
    }
    const pending = !founder && rules.review;
    data.items.push({
      ...fields,
      id: item_id,
      author: person.id,
      revision: 1,
      state: pending ? "pending" : "visible",
      created_at: now,
      published_at: pending ? undefined : now,
    });
    if (pending) notify(state, founderId, "libraryPending", item_id, now);
    return commit(pending ? "pending" : "visible");
  }
  const x = find(body.p);
  if (!x || !openTo(x)) return reject("unavailable");
  if (endpoint === "read_item") {
    const waiting = line(x.id, "waiting").findIndex(
      (s) => s.profile === person.id,
    );
    return json({
      ...view(x, true),
      topic: data.topics[x.id],
      place_in_line: waiting < 0 ? undefined : waiting + 1,
      people:
        x.workshop && (founder || x.author === person.id)
          ? [...line(x.id, "registered"), ...line(x.id, "waiting")].map((s) => ({
              name: name(s.profile),
              status: s.status,
            }))
          : undefined,
    });
  }
  if (endpoint === "withdraw_item") {
    if (x.author !== person.id || !["pending", "visible"].includes(x.state))
      return reject("unavailable");
    const event = x.workshop && x.state === "visible";
    x.state = event ? "cancelled" : "removed";
    x.changed_at = now;
    if (event) tell(x, "workshopCancelled");
    return commit();
  }
  if (endpoint === "decide_item") {
    const next = {
      approve: ["pending", "visible"],
      decline: ["pending", "declined"],
      hide: ["visible", "hidden"],
      restore: ["hidden", "visible"],
      cancel: ["visible", "cancelled"],
    }[body.decision];
    if (!founder) return reject("unavailable");
    if (x.state !== next?.[0]) return reject("invalid decision");
    if (body.decision !== "approve" && !body.why?.trim())
      return reject("reason required");
    Object.assign(x, { state: next[1], reason: body.why, decided_at: now });
    if (x.state === "visible") x.published_at ??= now;
    if (x.author !== founderId)
      notify(state, x.author, "libraryDecision", x.id + now, now);
    if (x.workshop && ["hide", "cancel"].includes(body.decision)) {
      x.changed_at = now;
      tell(x, "workshopCancelled");
    }
    fill(x);
    return commit();
  }
  // join_workshop
  const mine = own(x.id);
  if (!body.attend) {
    if (mine) mine.status = "cancelled";
    fill(x);
    return commit("cancelled");
  }
  if (!x.workshop || x.state !== "visible") return reject("unavailable");
  if (over(x)) return reject("workshop started");
  if (mine && mine.status !== "cancelled") return json(mine.status);
  if (!founder && !balance(x.minimum)) return reject("balance required");
  const status =
    !x.seats || line(x.id, "registered").length < x.seats
      ? "registered"
      : "waiting";
  if (status === "waiting" && !rules.waitlist) return reject("workshop full");
  if (mine) Object.assign(mine, { status, queued_at: now, changed_at: undefined });
  else
    data.signups.push({ item: x.id, profile: person.id, status, queued_at: now });
  return commit(status);
}
