import type { Screen } from "./types";

/** Earlier and later pages of a list, with the position and the exact total. */
export function Pager({
  t,
  page,
  size,
  shown,
  total,
  go,
  busy = false,
  oldestFirst = false,
}: Screen & {
  page: number;
  size: number;
  shown: number;
  total: number;
  go: (page: number) => void;
  busy?: boolean;
  oldestFirst?: boolean;
}) {
  const labels = ["newerReports", "olderReports"];
  if (oldestFirst) labels.reverse();
  return (
    <div className="row">
      {page > 0 && (
        <button type="button" disabled={busy} onClick={() => go(page - 1)}>
          {t(labels[0])}
        </button>
      )}
      {!busy && (
        <span role="status">
          <bdi dir="ltr">
            {shown ? page * size + 1 : 0}–{page * size + shown} / {total}
          </bdi>
        </span>
      )}
      {(page + 1) * size < total && (
        <button type="button" disabled={busy} onClick={() => go(page + 1)}>
          {t(labels[1])}
        </button>
      )}
    </div>
  );
}
