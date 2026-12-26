// Opens a list, waits briefly for it to load, then moves focus to one record.
// Without a record, or when it is on another page of the list, the list itself is shown.
let latest = 0;
export function openRecord(selector: string, id?: string) {
  const turn = ++latest;
  const until = Date.now() + 3000;
  function find() {
    if (turn !== latest) return;
    const list = document.querySelector<HTMLElement>(selector);
    if (list instanceof HTMLDetailsElement) list.open = true;
    const record = id
      ? (list?.querySelector<HTMLElement>(
          `[data-record="${CSS.escape(id)}"]`,
        ) ?? document.getElementById(id))
      : null;
    // A tab that was just chosen stays hidden until the next render.
    const ready = list && !list.closest("[hidden]") && (record || !id);
    if (!ready && Date.now() < until) {
      setTimeout(find, 50);
      return;
    }
    const target = record ?? list;
    if (!target) return;
    const panel = target.closest("details");
    if (panel) panel.open = true;
    target.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    const control = target.querySelector<HTMLElement>("button,summary,select");
    if (!control) target.tabIndex = -1;
    (control ?? target).focus({ preventScroll: true });
  }
  find();
}
