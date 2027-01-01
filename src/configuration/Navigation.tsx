import { tr } from "../i18n";
import type {
  Navigation,
  ModuleId,
  Tab,
  Language,
  Screen,
} from "../core/types";

export const defaultNavigation: Navigation = {
  home: "report",
  layout: "spiral",
  scale: 1,
  tabs: [
    {
      id: "report",
      label: { he: "דיווח", en: "Report" },
      icon: "✎",
      visible: true,
    },
    {
      id: "spiral",
      label: { he: "ספירלה", en: "Spiral" },
      icon: "◎",
      visible: true,
    },
    {
      id: "wallet",
      label: { he: "ארנק", en: "Wallet" },
      icon: "◈",
      visible: true,
    },
    {
      id: "governance",
      label: { he: "הצבעות", en: "Votes" },
      icon: "✓",
      visible: true,
    },
    {
      id: "community",
      label: { he: "קהילה", en: "Community" },
      icon: "✿",
      visible: true,
    },
    {
      id: "account",
      label: { he: "חשבון", en: "Account" },
      icon: "●",
      visible: true,
    },
  ],
};

/** Layouts saved before the community tab existed show it just before the last tab. */
export function withCommunity(nav: Navigation): Navigation {
  if (nav.tabs.some((tab) => tab.id === "community")) return nav;
  const tabs = nav.tabs.slice();
  tabs.splice(
    -1,
    0,
    defaultNavigation.tabs.find((tab) => tab.id === "community")!,
  );
  return { ...nav, tabs };
}

const navigationPaths: Record<ModuleId, string> = {
  spiral: "M12 3a9 9 0 1 0 9 9c0-5-3-7-7-7a5 5 0 1 0 5 5c0-3-2-4-4-4a3 3 0 1 0 3 3c0-1-1-2-2-2",
  report: "M12 4v16 M4 12h16",
  wallet: "M4 7V5a2 2 0 0 1 2-2h13 M4 7h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2 M16 14h4",
  governance: "M4 20V11 M10 20V5 M16 20V9 M22 20H2",
  community: "M4 5h16v11H11l-5 4v-4H4Z",
  account: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-3a8 8 0 0 1 16 0v3",
};
export function TabIcon({ tab }: { tab: Tab }) {
  const standard = defaultNavigation.tabs.find((item) => item.id === tab.id)?.icon;
  return tab.icon === standard ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={navigationPaths[tab.id]} /></svg>
  ) : <span aria-hidden="true">{tab.icon}</span>;
}

export function Tabs({
  nav,
  lang,
  current,
  choose,
}: {
  nav: Navigation;
  lang: Language;
  current: ModuleId | "founder";
  choose?: (id: ModuleId) => void;
}) {
  return (
    <nav
      className="tabs"
      aria-label={tr(lang)(choose ? "memberTabs" : "previewTabs")}
    >
      {nav.tabs
        .filter((x) => x.visible)
        .map((x) =>
          choose ? (
            <button
              key={x.id}
              data-tab={x.id}
              aria-current={current === x.id ? "page" : undefined}
              onClick={() => choose(x.id)}
            >
              <TabIcon tab={x} />
              {x.label[lang]}
            </button>
          ) : (
            <div
              key={x.id}
              data-tab={x.id}
              aria-current={current === x.id ? "page" : undefined}
            >
              <TabIcon tab={x} />
              {x.label[lang]}
            </div>
          ),
        )}
    </nav>
  );
}

export function NavigationEditor({
  t,
  nav,
  change,
}: Screen & { nav: Navigation; change: (nav: Navigation) => void }) {
  const lang = t("languageCode") as Language;
  function update(id: string, patch: Partial<Tab>) {
    change({
      ...nav,
      tabs: nav.tabs.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab)),
    });
  }
  function move(index: number, step: number) {
    const tabs = nav.tabs.slice();
    tabs.splice(index + step, 0, ...tabs.splice(index, 1));
    change({ ...nav, tabs });
  }
  return (
    <details>
      <summary>{t("navigation")}</summary>
      <label>
        {t("defaultTab")}
        <select
          value={nav.home}
          onChange={(e) => change({ ...nav, home: e.target.value as ModuleId })}
        >
          {nav.tabs
            .filter((x) => x.visible)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.label[lang]}
              </option>
            ))}
        </select>
      </label>
      {nav.tabs.map((tab, i) => (
        <fieldset key={tab.id} className="tabSettings">
          <legend>
            {defaultNavigation.tabs.find((x) => x.id === tab.id)?.label[lang]}
          </legend>
          <div className="row">
            {(["he", "en"] as Language[]).map((l) => (
              <label key={l}>
                {l === "he" ? "עברית" : "English"}
                <input
                  lang={l}
                  dir={l === "he" ? "rtl" : "ltr"}
                  required
                  maxLength={30}
                  value={tab.label[l]}
                  onChange={(e) =>
                    update(tab.id, {
                      label: { ...tab.label, [l]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            {t("icon")}
            <select
              value={tab.icon}
              onChange={(e) => update(tab.id, { icon: e.target.value })}
            >
              {["◎", "✎", "◈", "✓", "●", "☀", "✿", "★"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={tab.visible}
              disabled={tab.id === "account" || tab.id === nav.home}
              onChange={() => update(tab.id, { visible: !tab.visible })}
            />
            {t("enabled")}
          </label>
          <div className="row">
            <button
              aria-label={t("moveUp")}
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              ↑
            </button>
            <button
              aria-label={t("moveDown")}
              disabled={i === nav.tabs.length - 1}
              onClick={() => move(i, 1)}
            >
              ↓
            </button>
          </div>
        </fieldset>
      ))}
      <label>
        {t("layout")}
        <select
          value={nav.layout}
          onChange={(e) =>
            change({ ...nav, layout: e.target.value as Navigation["layout"] })
          }
        >
          <option value="spiral">{t("spiral")}</option>
          <option value="grid">{t("grid")}</option>
        </select>
      </label>
      <label>
        {t("photoSize")}
        <select
          value={nav.scale}
          onChange={(e) => change({ ...nav, scale: +e.target.value })}
        >
          {[1, 1.5, 2].map((x) => (
            <option key={x} value={x}>
              {x * 100}%
            </option>
          ))}
        </select>
      </label>
      {(["thumbnail", "spacing"] as const).map((key) => (
        <label key={key}>
          {t(key)}
          <select
            value={nav[key] ?? (key === "thumbnail" ? 55 : 8)}
            onChange={(e) => change({ ...nav, [key]: Number(e.target.value) })}
          >
            {(key === "thumbnail" ? [44, 55, 70] : [4, 8, 16]).map((n) => (
              <option value={n} key={n}>
                {n} px
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        {t("background")}
        <select
          value={nav.background ?? "garden"}
          onChange={(e) =>
            change({
              ...nav,
              background: e.target.value as Navigation["background"],
            })
          }
        >
          {["garden", "sky", "plain"].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => change(defaultNavigation)}>
        {t("resetTabs")}
      </button>
    </details>
  );
}
