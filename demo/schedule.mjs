import { randomUUID } from "node:crypto";

export function supersedeSchedule(state) {
  for (const row of state.schedule ?? [])
    if (row.state === "pending") row.state = "superseded";
}

export function publishDueConfigs(state, save, clock = Date.now()) {
  for (const row of state.schedule ?? []) {
    if (row.state !== "pending" || Date.parse(row.due_at) > clock) continue;
    const draft = state.versions[0];
    if (draft.state !== "draft" || row.draft !== draft.version)
      row.state = "superseded";
    else {
      for (const live of state.versions)
        if (live.state === "published") live.state = "retired";
      state.versions.unshift({
        version: draft.version + 1,
        state: "published",
        data: draft.data,
        created_at: new Date(clock).toISOString(),
      });
      row.state = "published";
    }
    save(state);
  }
}

export function scheduleApi({ path, method, person, body, state, save, json }) {
  const jobs = (state.schedule ??= []);
  const founder = person?.role === "founder";
  if (method === "GET" && path === "/rest/v1/config_schedule")
    return json(founder ? jobs.slice(0, 10) : []);
  if (
    method !== "POST" ||
    !["schedule_config", "cancel_config"].some(
      (name) => path === "/rest/v1/rpc/" + name,
    )
  )
    return false;
  if (!founder) return json({ message: "Founder required" }, 403);
  if (path.endsWith("/cancel_config")) {
    const row = jobs.find(
      (item) => item.id === body.job && item.state === "pending",
    );
    if (!row) throw Error("Schedule already resolved");
    row.state = "cancelled";
    save(state);
    return json(null);
  }
  const draft = state.versions[0];
  const due = Date.parse(body.due_at);
  if (
    draft.state !== "draft" ||
    body.expected !== draft.version ||
    !Number.isFinite(due) ||
    due <= Date.now() ||
    jobs.some((row) => row.state === "pending")
  )
    throw Error("Invalid or stale schedule");
  const id = randomUUID();
  jobs.unshift({
    id,
    draft: draft.version,
    due_at: new Date(due).toISOString(),
    state: "pending",
  });
  save(state);
  return json(id);
}
