import { forum, forumApi } from "./forum.mjs";
import { libraryApi } from "./library.mjs";
import { notify } from "./notifications.mjs";
import { people } from "./seed.mjs";

// Simulated only. The real checks are in supabase/migrations/0058_author_notes.sql.
const founderId = people[0].id;

export function notesApi(args) {
  const { path, method, person, body, state, json, save } = args;
  const endpoint = path.split("/").at(-1);
  if (
    method !== "POST" ||
    path !== "/rest/v1/rpc/" + endpoint ||
    !["send_note", "read_notes", "note_events"].includes(endpoint)
  )
    return false;
  const notes = (state.notes ??= []);
  const reject = (message) => json({ code: "P0001", message }, 400);
  if (!person) return reject("membership required");
  const founder = person.role === "founder";
  const find = (area, id) =>
    (area === "forum"
      ? forum(state).posts.filter((x) => !x.topic)
      : (state.library?.items ?? [])
    ).find((x) => x.id === id && x.state !== "removed");
  if (endpoint === "read_notes")
    return json(
      notes
        .filter(
          (n) =>
            n.area === body.kind &&
            n.record === body.record_id &&
            (founder || n.recipient === person.id),
        )
        .map(({ id, body, created_at }) => ({ id, body, created_at })),
    );
  if (endpoint === "note_events")
    return json(
      notes
        .filter((n) => n.recipient === person.id && find(n.area, n.record))
        .map((n) => ({
          at: n.created_at,
          area: n.area,
          record: n.record,
          title: find(n.area, n.record).title,
        })),
    );
  const target = find(body.kind, body.record_id);
  if (!founder || !target || target.author === founderId)
    return reject("unavailable");
  const content = body.content;
  if (!content?.trim() || content.length > 1000) return reject("invalid note");
  if (notes.some((n) => n.id === body.note_id)) return json(null);
  if (body.approve) {
    let refused;
    const forumNote = body.kind === "forum";
    (forumNote ? forumApi : libraryApi)({
      ...args,
      path: "/rest/v1/rpc/" + (forumNote ? "moderate_post" : "decide_item"),
      body: { p: target.id, decision: "approve", why: null },
      json: (value, status) => ((refused = status && value), true),
      save: () => {},
    });
    if (refused) return json(refused, 400);
  }
  const now = new Date().toISOString();
  notes.push({
    id: body.note_id,
    area: body.kind,
    record: target.id,
    recipient: target.author,
    body: content,
    created_at: now,
  });
  notify(state, target.author, "authorNote", body.note_id, now);
  save(state);
  return json(null);
}
