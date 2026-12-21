import { tr } from "../i18n";
import type {
  Navigation,
  ModuleId,
  Tab,
  Language,
  Screen,
} from "../core/types";

export const defaultNavigation: Navigation = {
  home: "spiral",
  layout: "spiral",
  scale: 1,
  tabs: [
    {
      id: "spiral",
      label: { he: "ספירלה", en: "Spiral" },
      icon: "◎",
      visible: true,
    },
    {
      id: "report",
      label: { he: "דיווח", en: "Report" },
      icon: "✎",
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
      id: "account",
      label: { he: "חשבון", en: "Account" },
      icon: "●",
      visible: true,
    },
  ],
};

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
              aria-current={current === x.id ? "page" : undefined}
              onClick={() => choose(x.id)}
            >
              <span aria-hidden="true">{x.icon}</span>
              {x.label[lang]}
            </button>
          ) : (
            <div
              key={x.id}
              aria-current={current === x.id ? "page" : undefined}
            >
              <span>{x.icon}</span>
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
