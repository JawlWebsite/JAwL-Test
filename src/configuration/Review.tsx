import { appearanceKeys, options } from "./appearance";
import { pageIds } from "../core/types";
import type { Copy, Language, Screen, Settings } from "../core/types";
import { defaultNavigation } from "./Navigation";
import { NAME, appTitle, namesOf } from "../core/name";

type Translate = Screen["t"];
export const contentFields = [
  "intro",
  "welcome",
  "slogan",
  "faq",
  "rules",
  "privacy",
] as const;

// Match tabs by module even when reordered. Compare blocks by their page
// position since those entries have no identity outside a single version.
function fields(data: Settings, t: Translate) {
  const page = data.public ?? {};
  const nav = page.navigation ?? defaultNavigation;
  const lang = t("languageCode") as Language;
  const result = new Map<string, string>();
  const add = (label: string, value?: string) => {
    if (value !== undefined) result.set(label, value);
  };
  const copy = (label: string, value?: Copy) => {
    add(label + " · עברית", value?.he);
    add(label + " · English", value?.en);
  };
  const toggle = (flag: boolean) => t(flag ? "switchOn" : "switchOff");
  const moduleName = (id: string) =>
    defaultNavigation.tabs.find((x) => x.id === id)?.label[lang] ?? id;
  add(t("section_name"), data.name);
  add(t("appTitle"), appTitle(page.title));
  add(t("pointsLabel"), namesOf(page).points);
  for (const k of appearanceKeys)
    add(t(k), t(page.appearance?.[k] ?? options[k][0]));
  add(
    t("logo"),
    {
      spiral: NAME,
      leaf: "🌿",
      sun: "☀",
      // Two pictures differ here by the start of their ID.
      own: t("ownLogo") + " · " + page.appearance?.logoImage?.slice(0, 8),
    }[page.appearance?.logo ?? "spiral"],
  );
  add(
    t("defaultLanguage"),
    page.appearance?.language === "en" ? "English" : "עברית",
  );
  for (const k of contentFields) copy(t("edit_" + k), page[k]);
  for (const id of pageIds) copy(t(id), page.pages?.[id]);
  page.blocks?.forEach((b, i) => {
    const label = t("blockNumber") + " " + (i + 1);
    add(label + " · " + t("kind"), t(b.type));
    if (b.type === "divider") return;
    copy(label, b.text);
    if (b.type === "faqEntry") copy(label + " · " + t("answer"), b.answer);
    if ("target" in b) add(label + " · " + t("target"), t(b.target));
  });
  add(t("section_members") + " · " + t("title"), data.members?.title);
  copy(t("announcement"), data.members?.announcement);
  add(t("defaultTab"), moduleName(nav.home));
  nav.tabs.forEach((tab, i) => {
    const label = moduleName(tab.id) + " · ";
    add(label + t("position"), String(i + 1));
    add(label + t("enabled"), toggle(tab.visible));
    add(label + t("icon"), tab.icon);
    copy(label + t("tabLabel"), tab.label);
  });
  add(t("layout"), t(nav.layout));
  add(t("photoSize"), nav.scale * 100 + "%");
  add(t("thumbnail"), (nav.thumbnail ?? 55) + " px");
  add(t("spacing"), (nav.spacing ?? 8) + " px");
  add(t("background"), t(nav.background ?? "garden"));
  add(
    t("mode"),
    t(
      data.registration_mode === "invite"
        ? "invite_approval"
        : (data.registration_mode ?? "approval"),
    ),
  );
  for (const method of ["username", "email", "google"] as const)
    add(
      t("section_methods") + " · " + t(method),
      toggle(data.methods?.[method] ?? method === "username"),
    );
  return result;
}

export function Review({
  t,
  before,
  after,
}: Screen & { before: Settings; after: Settings }) {
  const published = fields(before, t);
  const candidate = fields(after, t);
  const changes = Array.from(
    new Set([...published.keys(), ...candidate.keys()]),
  ).filter((k) => published.get(k) !== candidate.get(k));
  if (!changes.length) return <p>{t("unchanged")}</p>;
  return (
    <details className="changes" open>
      <summary>
        {t("reviewSettings")} ({changes.length})
      </summary>
      <dl>
        {changes.map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {t("published")} · <bdi>{published.get(label) ?? t("unset")}</bdi>
            </dd>
            <dd>
              {t("inEditor")} · <bdi>{candidate.get(label) ?? t("unset")}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
