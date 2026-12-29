import { forum, forumApi } from "./forum.mjs";
import { notify } from "./notifications.mjs";
import { rulesFor, ruleAreas } from "./rules.mjs";
import { people } from "./seed.mjs";
import { balanceUnits } from "./wallet.mjs";

// Simulated only. The real checks are in supabase/migrations/0057_reuse.sql.
const founderId = people[0].id;
const day = 86400000;
const bucket = "/storage/v1/object/jawl-proof/";
const pathOf = (id) => "00000000-0000-0000-0000-000000000001/" + id + ".jpg";
const { categories, conditions } = ruleAreas.reuse.defaults;
const same = (a, b) => a?.he === b?.he && a?.en === b?.en;
const name = (id) => people.find((x) => x.id === id).profile.display_name;
const gone = ["kept", "declined", "retired"];

function store(state) {
  if (state.store) return state.store;
  const at = "2026-12-22T09:00:00.000Z";
  const thing = (id, donor, picture, fields) => ({
    id: "c1000000-0000-4000-8000-00000000000" + id,
    donor,
    picture,
    revision: 1,
    state: "available",
    created_at: at,
    received_at: at,
    ...fields,
  });
  return (state.store = {
    topics: {},
    objects: [
      thing(1, "maya", "tool-shelf", {
        title: "מדף כלי עבודה / Tool shelf",
        category: categories[2],
        condition: conditions[0],
        body: "מדף עץ עם ווים.\nA wooden shelf with hooks.",
      }),
      thing(2, "lior", "storeroom-led", {
        title: "מנורת לד / LED lamp",
        category: categories[1],
        condition: conditions[1],
        body: "",
        state: "out",
      }),
    ],
    requests: [
      {
        id: "c1000000-0000-4000-8000-0000000000a1",
        object: "c1000000-0000-4000-8000-000000000002",
        profile: "amir",
        kind: "borrow",
        days: 7,
        state: "out",
        created_at: at,
        handed_at: at,
        due_at: new Date(Date.now() - day).toISOString(),
      },
    ],
  });
}

export function storeApi(args) {
  const { path, method, person, body, state, json, save, image, seedImage } =
    args;
  const photo = method === "GET" && path.startsWith(bucket);
  const endpoint = path.split("/").at(-1);
  const names = [
    "read_store",
    "read_object",
    "store_queue",
    "store_events",
    "save_object",
    "withdraw_object",
    "decide_object",
    "request_object",
    "cancel_request",
    "decide_request",
  ];
  const linked =
    (endpoint === "discuss_record" && body?.kind === "reuse") ||
    endpoint === "topic_source";
  if (
    !photo &&
    (method !== "POST" ||
      path !== "/rest/v1/rpc/" + endpoint ||
      !(names.includes(endpoint) || linked))
  )
    return false;
  const data = store(state);
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return photo ? false : reject("membership required");
  const founder = person.role === "founder";
  const { version, data: rules } = rulesFor(forum(state).rules, "reuse");
  const now = new Date().toISOString();
  const commit = (value = null) => {
    save(state);
    return json(value);
  };
  const find = (id) => data.objects.find((x) => x.id === id);
  const asked = (id) => data.requests.filter((r) => r.object === id);
  const line = (id) =>
    asked(id)
      .filter((r) => r.state === "waiting")
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const mineOf = (id) => asked(id).filter((r) => r.profile === person.id);
  const openTo = (x) =>
    x.state !== "removed" &&
    (founder ||
      x.donor === person.id ||
      mineOf(x.id).some((r) => ["out", "kept"].includes(r.state)) ||
      (["available", "out"].includes(x.state) && rules.enabled));
  if (photo) {
    const x = data.objects.find((o) => pathOf(o.id) === path.slice(bucket.length));
    if (!x || !openTo(x)) return false;
    return image(
      x.picture
        ? seedImage(x.picture)
        : Buffer.from(state.uploads[pathOf(x.id)].jpeg, "base64"),
      "image/jpeg",
    );
  }
  const can = (op) =>
    rules.enabled &&
    (founder ||
      rules[op] === "members" ||
      (rules[op] === "threshold" &&
        balanceUnits(state, person) / 1000 >= rules.minimum));
  const late = (r) => r.state === "out" && r.due_at < now;
  const view = (x, whole) => {
    const out = asked(x.id).find((r) => r.state === "out");
    const own = mineOf(x.id)
      .filter((r) => r.state !== "cancelled")
      .at(-1);
    return {
      id: x.id,
      revision: x.revision,
      title: x.title,
      category: x.category,
      condition: x.condition,
      body: whole ? x.body : undefined,
      photo: pathOf(x.id),
      state: x.state,
      at: x.received_at ?? x.created_at,
      edited_at: x.edited_at,
      mine: x.donor === person.id,
      author: name(x.donor),
      reason: x.donor === person.id || founder ? (x.reason ?? undefined) : undefined,
      back_at:
        out && (!late(out) || founder || out.profile === person.id)
          ? out.due_at
          : undefined,
      waiting: line(x.id).length,
      request: own && {
        id: own.id,
        kind: own.kind,
        days: own.days,
        state: own.state,
        due_at: own.due_at,
        late: late(own),
        reason: own.state === "declined" ? (own.reason ?? undefined) : undefined,
        line: own.state === "waiting" ? line(x.id).indexOf(own) + 1 : undefined,
      },
    };
  };
  const tell = (r, kind) => {
    if (r.profile !== person.id) notify(state, r.profile, kind, r.id, now);
  };
  const clear = (id, reason) => {
    for (const r of line(id)) {
      Object.assign(r, { state: "declined", closed_at: now, reason });
      tell(r, "storeDeclined");
    }
  };
  const hand = (r) => {
    Object.assign(r, {
      state: r.kind === "keep" ? "kept" : "out",
      handed_at: now,
      due_at:
        r.kind === "borrow"
          ? new Date(Date.now() + r.days * day).toISOString()
          : undefined,
    });
    find(r.object).state = r.state;
    tell(r, "storeApproved");
    if (r.state === "kept") clear(r.object);
  };
  const advance = (x) => {
    const next = line(x.id)[0];
    if (x.state !== "available" || rules.approval || !rules.enabled || !next)
      return;
    hand(next);
    if (!founder) notify(state, founderId, "storeOut", next.id, now);
  };

  if (endpoint === "read_store") {
    const q = (body.words ?? "").trim().toLowerCase();
    const shown = data.objects.filter(openTo);
    return json({
      version,
      rules,
      can: { offer: can("offer"), request: can("request") },
      objects: shown
        .filter(
          (x) =>
            (rules.enabled || founder) &&
            (body.closed
              ? founder && gone.includes(x.state)
              : ["available", "out"].includes(x.state)) &&
            (!body.label || same(x.category, body.label)) &&
            (x.title + "\n" + x.body).toLowerCase().includes(q),
        )
        .map((x) => view(x))
        .sort((a, b) => (b.at + b.id).localeCompare(a.at + a.id))
        .filter(
          (x) =>
            !body.before_at || x.at + x.id < body.before_at + body.before_id,
        )
        .slice(0, 21),
      own:
        body.before_at || body.closed
          ? []
          : shown
              .filter(
                (x) =>
                  x.donor === person.id ||
                  mineOf(x.id).some((r) =>
                    ["waiting", "out", "kept"].includes(r.state),
                  ),
              )
              .map((x) => view(x)),
    });
  }
  if (endpoint === "store_queue") {
    if (!founder) return reject("founder with MFA required");
    return json({
      offers: data.objects.filter((x) => x.state === "offered").map((x) => view(x)),
      requests: data.objects
        .filter((x) => x.state === "available" && line(x.id).length)
        .map((x) => view(x)),
      loans: data.requests
        .filter((r) => r.state === "out")
        .sort((a, b) => a.due_at.localeCompare(b.due_at))
        .map((r) => ({
          ...view(find(r.object)),
          holder: name(r.profile),
          late: late(r),
        })),
    });
  }
  if (endpoint === "store_events")
    return json([
      ...data.objects
        .filter((x) => x.donor === person.id && x.decided_at && openTo(x))
        .map((x) => ({
          kind: "storeDecision",
          at: x.decided_at,
          object: x.id,
          title: x.title,
        })),
      ...data.requests
        .filter((r) => r.profile === person.id && openTo(find(r.object)))
        .flatMap((r) => {
          const place = { object: r.object, title: find(r.object).title };
          return [
            ...(r.handed_at
              ? [{ ...place, kind: "storeApproved", at: r.handed_at }]
              : []),
            ...(r.state === "declined"
              ? [{ ...place, kind: "storeDeclined", at: r.closed_at }]
              : []),
            ...(["returned", "lost"].includes(r.state)
              ? [{ ...place, kind: "storeClosed", at: r.closed_at }]
              : []),
          ];
        }),
    ]);
  if (endpoint === "topic_source") {
    const found = Object.entries(data.topics).find(([, id]) => id === body.p);
    if (!found) return false;
    const x = find(found[0]);
    return json(openTo(x) ? [{ area: "reuse", id: x.id, title: x.title }] : []);
  }
  if (endpoint === "discuss_record") {
    const x = find(body.record_id);
    if (!x || !openTo(x) || !["available", "out"].includes(x.state))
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
  if (endpoint === "save_object") {
    const { object_id, expected, entry } = body;
    const x = find(object_id);
    if (x && !founder && x.donor !== person.id) return reject("unavailable");
    if ((x?.revision ?? 0) !== expected) return reject("stale item");
    if (x && !founder && x.state !== "offered") return reject("item locked");
    if (!can("offer")) return reject("not allowed");
    if (!entry.title?.trim()) return reject("invalid item");
    if (x) {
      Object.assign(x, entry, { revision: x.revision + 1, edited_at: now });
      return commit(x.state);
    }
    const today = data.objects.filter(
      (o) =>
        o.donor === person.id && o.created_at.slice(0, 10) === now.slice(0, 10),
    );
    if (!founder && today.length >= rules.daily)
      return reject("daily store limit");
    const upload = state.uploads?.[pathOf(object_id)];
    if (!upload?.verified || upload.owner !== person.id)
      return reject("proof unavailable");
    data.objects.push({
      ...entry,
      id: object_id,
      donor: person.id,
      revision: 1,
      state: founder ? "available" : "offered",
      created_at: now,
      received_at: founder ? now : undefined,
    });
    if (!founder) notify(state, founderId, "storeOffer", object_id, now);
    return commit(founder ? "available" : "offered");
  }
  if (["cancel_request", "decide_request"].includes(endpoint)) {
    const r = data.requests.find((q) => q.id === body.p);
    const x = r && find(r.object);
    if (endpoint === "cancel_request") {
      if (r?.profile !== person.id || r.state !== "waiting")
        return reject("unavailable");
      Object.assign(r, { state: "cancelled", closed_at: now });
      return commit();
    }
    if (!r || !founder) return reject("unavailable");
    const { decision, why } = body;
    const fits = {
      approve: r.state === "waiting" && x.state === "available",
      decline: r.state === "waiting",
      return: r.state === "out",
      lost: r.state === "out",
    };
    if (!fits[decision]) return reject("invalid decision");
    if (["decline", "lost"].includes(decision) && !why?.trim())
      return reject("reason required");
    if (decision === "approve") hand(r);
    else if (decision === "decline") {
      Object.assign(r, { state: "declined", closed_at: now, reason: why });
      tell(r, "storeDeclined");
    } else {
      const lost = decision === "lost";
      Object.assign(r, {
        state: lost ? "lost" : "returned",
        closed_at: now,
        reason: why ?? undefined,
      });
      x.state = lost ? "retired" : "available";
      if (lost) x.reason = why;
      tell(r, "storeClosed");
      if (lost) clear(x.id);
      else advance(x);
    }
    return commit();
  }
  const x = find(body.p);
  if (!x || !openTo(x)) return reject("unavailable");
  if (endpoint === "read_object")
    return json({
      ...view(x, true),
      topic: data.topics[x.id],
      history: founder
        ? asked(x.id).map((r) => ({
            id: r.id,
            name: name(r.profile),
            kind: r.kind,
            days: r.days,
            note: r.note ?? undefined,
            state: r.state,
            asked_at: r.created_at,
            handed_at: r.handed_at,
            due_at: r.due_at,
            closed_at: r.closed_at,
            late: late(r),
            reason: r.reason,
          }))
        : undefined,
    });
  if (endpoint === "withdraw_object") {
    if (x.donor !== person.id || x.state !== "offered")
      return reject("unavailable");
    x.state = "removed";
    return commit();
  }
  if (endpoint === "decide_object") {
    const next = {
      receive: ["offered", "available"],
      decline: ["offered", "declined"],
      retire: ["available", "retired"],
      restore: ["retired", "available"],
    }[body.decision];
    if (!founder) return reject("unavailable");
    if (x.state !== next?.[0]) return reject("invalid decision");
    if (body.decision !== "receive" && !body.why?.trim())
      return reject("reason required");
    Object.assign(x, { state: next[1], reason: body.why, decided_at: now });
    if (x.state === "available") x.received_at ??= now;
    if (x.donor !== founderId)
      notify(state, x.donor, "storeDecision", x.id + now, now);
    if (x.state === "retired") clear(x.id, body.why);
    return commit();
  }
  // request_object
  const { request_id, want, for_days, explain } = body;
  const prior = data.requests.find((r) => r.id === request_id);
  if (prior) return json(prior.state);
  if (!["available", "out"].includes(x.state)) return reject("unavailable");
  if (mineOf(x.id).some((r) => ["waiting", "out"].includes(r.state)))
    return reject("already requested");
  if (!can("request") || !["both", want].includes(rules.uses))
    return reject("not allowed");
  if (want === "borrow" && !(for_days >= 1 && for_days <= rules.days))
    return reject("invalid days");
  if (!rules.line && (x.state === "out" || line(x.id).length))
    return reject("object taken");
  const held = data.requests.filter(
    (r) => r.profile === person.id && ["waiting", "out"].includes(r.state),
  );
  if (!founder && held.length >= rules.held) return reject("store limit");
  const r = {
    id: request_id,
    object: x.id,
    profile: person.id,
    kind: want,
    days: for_days ?? undefined,
    note: explain,
    state: "waiting",
    created_at: now,
  };
  data.requests.push(r);
  if (!rules.approval) advance(x);
  else if (!founder) notify(state, founderId, "storeRequest", request_id, now);
  return commit(r.state);
}
