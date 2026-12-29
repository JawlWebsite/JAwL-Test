export function notify(state, recipient, kind, event, at) {
  const notices = (state.notices ??= []);
  const id = [event, kind, recipient].join(":");
  if (!notices.some((row) => row.id === id))
    notices.unshift({
      id,
      recipient,
      kind,
      // The server stamps a notice and its event in one transaction.
      created_at: at ?? new Date().toISOString(),
      read_at: null,
    });
}

export function noticeApi({ path, method, person, body, state, json, save }) {
  if (method === "GET" && path === "/rest/v1/notifications")
    return json(
      person
        ? (state.notices ?? []).filter((row) => row.recipient === person.id)
        : [],
    );
  if (method === "POST" && path === "/rest/v1/rpc/read_notice") {
    const row = state.notices?.find(
      (item) => item.id === body.n && item.recipient === person?.id,
    );
    if (!row) return json({ message: "Demo notification unavailable" }, 403);
    if (!row.read_at) {
      row.read_at = new Date().toISOString();
      save(state);
    }
    return json(null);
  }
  return false;
}
