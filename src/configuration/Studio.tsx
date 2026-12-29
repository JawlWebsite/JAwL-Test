import { Schedule } from "./Schedule";
import { presentation, options, appearanceKeys } from "./appearance";
import { infoPages, pageIds, type InfoPage } from "../core/types";
import { Review, contentFields } from "./Review";
import { PhotoLayout } from "../spiral/PhotoLayout";
import { tr } from "../i18n";
import {
  Tabs,
  defaultNavigation,
  NavigationEditor,
  withCommunity,
} from "./Navigation";
import { useState } from "react";
import type {
  Screen,
  Version,
  Settings,
  Copy,
  Language,
  Block,
  Method,
  RegistrationMode,
} from "../core/types";
import { sb, C, must } from "../api";
import { Brand, Information, Instructions } from "./Brand";
import { NAME, appTitle, namesOf } from "../core/name";
import { saveLogo } from "./Logo";

const languages: Language[] = ["he", "en"];
const empty = (): Copy => ({ he: "", en: "" });
type Props = Screen & { versions: Version[]; ready: Record<string, boolean> };

export function Studio({ t, versions, ready }: Props) {
  const [latest] = useState(versions[0]);
  const expected_version = latest?.version ?? 0;
  const [conflict, setConflict] = useState(false);
  const stale = conflict || expected_version !== (versions[0]?.version ?? 0);
  const live = versions.find((v) => v.state === "published");
  const [data, set] = useState<Settings>(latest?.data ?? {});
  // Edits always create a new object. Only an untouched retired snapshot
  // can be restored via the audited rollback procedure.
  const [source, loadSource] = useState<Version>();
  const restore =
    source?.state === "retired" && source.data === data ? source : undefined;
  const [lang, language] = useState(t("languageCode") as Language);
  const [busy, working] = useState(false);
  const [message, notify] = useState("");
  const [logoFailed, failLogo] = useState(false);
  const [mobile, narrow] = useState(false);
  const page = data.public ?? {};
  // A space typed at the end of the name is not part of it.
  const cleaned = (): Settings =>
    page.points && page.points !== page.points.trim()
      ? { ...data, public: { ...page, points: page.points.trim() } }
      : data;
  const nav = withCommunity(page.navigation ?? defaultNavigation);
  const style = page.appearance ?? {};
  const blocks = page.blocks ?? [];
  const update = (patch: Settings["public"]) =>
    set({ ...data, public: { ...page, ...patch } });
  const methods = {
    username: true,
    email: false,
    google: false,
    ...data.methods,
  };
  const run = async (fn: () => Promise<void>) => {
    working(true);
    notify("");
    try {
      await fn();
    } catch (error) {
      if (
        (error as { message?: string })?.message ===
        "configuration changed, reload"
      )
        setConflict(true);
      else notify(t("settingsFailed"));
    } finally {
      working(false);
    }
  };
  const validate = (candidate: unknown) =>
    must(sb.rpc("validate_config", { c: C, candidate }));
  const save = (draft: boolean) => {
    if (
      !draft &&
      !confirm(
        restore
          ? t("confirmRestore") + " " + restore.version + "?"
          : t("confirmPublish"),
      )
    )
      return;
    run(async () => {
      await must(
        !draft && restore
          ? sb.rpc("rollback_config", {
              c: C,
              to_version: restore.version,
              expected_version,
            })
          : sb.rpc(draft ? "save_config_draft" : "publish_config", {
              c: C,
              new_data: cleaned(),
              expected_version,
            }),
      );
      location.reload();
    });
  };
  const exportFile = () =>
    run(async () => {
      const checked = await validate(cleaned());
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(checked, null, 2)], {
          type: "application/json",
        }),
      );
      link.download = "jawl-config.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  async function chooseLogo(file: File) {
    working(true);
    failLogo(false);
    try {
      const logoImage = await saveLogo(file);
      // Editing is disabled meanwhile, so no other change is lost.
      update({ appearance: { ...style, logo: "own", logoImage } });
    } catch {
      failLogo(true);
    } finally {
      working(false);
    }
  }
  const importFile = (file: File) =>
    run(async () => {
      if (file.size > 200000) throw Error();
      const candidate = await validate(JSON.parse(await file.text()));
      if (confirm(t("replaceEditor"))) set(candidate);
    });
  function copy(
    label: string,
    value: Copy | undefined,
    change: (v: Copy) => void,
  ) {
    const incomplete = value && (!value.he.trim() || !value.en.trim());
    return (
      <fieldset>
        <legend>{label}</legend>
        {incomplete && <p>{t("bothLanguages")}</p>}
        {languages.map((l) => (
          <label key={l}>
            {l === "en" ? "English" : "עברית"}
            <textarea
              dir={l === "he" ? "rtl" : "ltr"}
              lang={l}
              maxLength={4000}
              value={value?.[l] ?? ""}
              onChange={(e) =>
                change({ ...empty(), ...value, [l]: e.target.value })
              }
            />
          </label>
        ))}
      </fieldset>
    );
  }
  function replaceBlock(index: number, b: Block) {
    update({ blocks: blocks.map((x, i) => (index === i ? b : x)) });
  }
  function changeKind(i: number, type: Block["type"]) {
    const old = blocks[i];
    const text = "text" in old ? old.text : empty();
    const losesText = type === "divider" && (text.en || text.he);
    const losesAnswer =
      old.type === "faqEntry" && (old.answer.en || old.answer.he);
    if ((losesText || losesAnswer) && !confirm(t("discardContent"))) return;
    if (type === "divider") replaceBlock(i, { type });
    else if (type === "faqEntry")
      replaceBlock(i, { type, text, answer: empty() });
    else if (type === "internalLink" || type === "pageButton")
      replaceBlock(i, {
        type,
        text,
        target:
          "target" in old
            ? old.target
            : (infoPages.find((id) => page.pages?.[id]) ?? "about"),
      });
    else replaceBlock(i, { type, text });
  }
  const brokenLink = blocks.some(
    (b) =>
      "target" in b &&
      (!page.pages?.[b.target]?.en.trim() ||
        !page.pages?.[b.target]?.he.trim()),
  );
  function move(i: number, offset: number) {
    const next = blocks.slice();
    next.splice(i + offset, 0, ...next.splice(i, 1));
    update({ blocks: next });
  }
  return (
    <section className="studio">
      <h2>{t("studio")}</h2>
      <p>
        {t("published")} · v{live?.version ?? 0}{" "}
        {latest?.state === "draft" && (
          <strong>
            {t("draft")} · v{latest.version}
          </strong>
        )}
      </p>
      <p>{t("scope")}</p>
      <details>
        <summary>{t("studioHelp")}</summary>
        <p>{t("studioCapabilities")}</p>
        <p>{t("studioLimits")}</p>
      </details>
      <fieldset disabled={busy}>
        <details open>
          <summary>{t("appearance")}</summary>
          <label>
            {t("appTitle")}
            <input
              maxLength={100}
              value={page.title ? appTitle(page.title) : ""}
              placeholder={NAME}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <label>
            {t("pointsLabel")}
            <input
              maxLength={20}
              value={page.points ?? ""}
              placeholder={NAME}
              aria-describedby="points-hint"
              onChange={(e) => {
                const points = e.target.value.replace(/\d/g, "").trimStart();
                update({ points: points || undefined });
              }}
            />
          </label>
          <p id="points-hint">{t("pointsHint")}</p>
          {appearanceKeys.map((k) => (
            <label key={k}>
              {t(k)}
              <select
                value={style[k] ?? options[k][0]}
                onChange={(e) =>
                  update({ appearance: { ...style, [k]: e.target.value } })
                }
              >
                {options[k].map((id) => (
                  <option key={id} value={id}>
                    {t(id)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            {t("logo")}
            <select
              value={style.logo ?? "spiral"}
              onChange={(e) =>
                update({
                  appearance: {
                    ...style,
                    logo: e.target.value as typeof style.logo,
                  },
                })
              }
            >
              <option value="spiral">{NAME}</option>
              <option value="leaf">🌿</option>
              <option value="sun">☀</option>
              <option value="own" disabled={!style.logoImage}>
                {t("ownLogo")}
              </option>
            </select>
          </label>
          <label>
            {t("chooseLogo")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-describedby="logo-hint"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) chooseLogo(file);
              }}
            />
          </label>
          <p id="logo-hint">{t("logoHint")}</p>
          {logoFailed && <p role="alert">{t("logoFailed")}</p>}
          <label>
            {t("defaultLanguage")}
            <select
              value={style.language ?? "he"}
              onChange={(e) =>
                update({
                  appearance: {
                    ...style,
                    language: e.target.value as Language,
                  },
                })
              }
            >
              <option value="he">עברית</option>
              <option value="en">English</option>
            </select>
          </label>
          <button onClick={() => update({ appearance: {}, title: NAME, points: undefined })}>
            {t("defaults")}
          </button>
        </details>
        <NavigationEditor
          t={t}
          nav={nav}
          change={(navigation) => update({ navigation })}
        />
        <details>
          <summary>{t("content")}</summary>
          {contentFields.map((k) => (
            <div key={k}>
              {copy(t("edit_" + k), page[k], (v) =>
                update({ [k]: v.en || v.he ? v : undefined }),
              )}
            </div>
          ))}
          {copy(t("announcement"), data.members?.announcement, (v) =>
            set({
              ...data,
              members: {
                ...data.members,
                announcement: v.en || v.he ? v : undefined,
              },
            }),
          )}
          <details>
            <summary>{t("information")}</summary>
            {pageIds.map((id) => (
              <div key={id}>
                {copy(t(id), page.pages?.[id], (v) =>
                  update({
                    pages: {
                      ...page.pages,
                      [id]: v.en || v.he ? v : undefined,
                    },
                  }),
                )}
              </div>
            ))}
          </details>
          {blocks.map((b, i) => (
            <article key={i}>
              <select
                aria-label={t("kind")}
                value={b.type}
                onChange={(e) => changeKind(i, e.target.value as Block["type"])}
              >
                {[
                  "heading",
                  "paragraph",
                  "card",
                  "faqEntry",
                  "divider",
                  "internalLink",
                  "pageButton",
                ].map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>
              {b.type !== "divider" &&
                copy(
                  t(b.type === "faqEntry" ? "question" : b.type),
                  b.text,
                  (text) => replaceBlock(i, { ...b, text }),
                )}
              {b.type === "faqEntry" &&
                copy(t("answer"), b.answer, (answer) =>
                  replaceBlock(i, { ...b, answer }),
                )}
              {"target" in b && (
                <label>
                  {t("target")}
                  <select
                    value={b.target}
                    onChange={(e) =>
                      replaceBlock(i, {
                        ...b,
                        target: e.target.value as InfoPage,
                      })
                    }
                  >
                    {infoPages.map((id) => (
                      <option key={id} value={id}>
                        {t(id)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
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
                  disabled={i === blocks.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button
                  onClick={() => {
                    if (confirm(t("removeBlock")))
                      update({ blocks: blocks.filter((_, j) => i !== j) });
                  }}
                >
                  {t("remove")}
                </button>
              </div>
            </article>
          ))}
          <button
            disabled={blocks.length >= 30}
            onClick={() =>
              update({
                blocks: [...blocks, { type: "paragraph", text: empty() }],
              })
            }
          >
            {t("addBlock")}
          </button>
        </details>
        <details>
          <summary>{t("mode")}</summary>
          <select
            value={data.registration_mode ?? "approval"}
            onChange={(e) =>
              set({
                ...data,
                registration_mode: e.target.value as RegistrationMode,
              })
            }
          >
            {["approval", "open", "invite", "invite_open", "closed"].map(
              (k) => (
                <option key={k} value={k}>
                  {t(k === "invite" ? "invite_approval" : k)}
                </option>
              ),
            )}
          </select>
          {(!ready.email || !ready.google) && <p>{t("providerSetup")}</p>}
          {(["username", "email", "google"] as Method[]).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={methods[k]}
                disabled={k !== "username" && !ready[k] && !methods[k]}
                onChange={() =>
                  set({ ...data, methods: { ...methods, [k]: !methods[k] } })
                }
              />{" "}
              <span>
                {t(k)}
                {k !== "username" && !ready[k] && methods[k] && (
                  <strong> · {t("blockedProvider")}</strong>
                )}
              </span>
            </label>
          ))}
        </details>
        <details>
          <summary>{t("versions")}</summary>
          {versions.map((v) => (
            <button
              key={v.version}
              onClick={() => {
                if (confirm(t("replaceEditor")))
                  run(async () => {
                    await validate(v.data);
                    loadSource(v);
                    set(v.data);
                  });
              }}
            >
              {t("loadVersion")} {v.version} · {t(v.state)} ·{" "}
              {new Date(v.created_at).toLocaleString()}
            </button>
          ))}
          <button onClick={exportFile}>{t("export")}</button>
          <label>
            {t("import")}
            <input
              type="file"
              accept="application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importFile(file);
                e.target.value = "";
              }}
            />
          </label>
        </details>
        <h3>{t("preview")}</h3>
        <div className="row">
          <button onClick={() => language(lang === "he" ? "en" : "he")}>
            {lang === "he" ? "English" : "עברית"}
          </button>
          <button onClick={() => narrow(!mobile)}>
            {t(mobile ? "wide" : "mobile")}
          </button>
        </div>
        <div
          className="preview"
          style={{ maxWidth: mobile ? 320 : "100%" }}
          {...presentation(style)}
          lang={lang}
          dir={lang === "he" ? "rtl" : "ltr"}
        >
          <Brand content={page} lang={lang} full preview />
          <Tabs nav={nav} lang={lang} current={nav.home} />
          <p>{tr(lang, namesOf(page))("samples")}</p>
          <PhotoLayout
            nav={nav}
            grid={nav.layout === "grid"}
            zoom={nav.scale}
            count={16}
            label={tr(lang, namesOf(page))("spiral")}
            render={(i, style) => (
              <span className="sample" style={style} key={i}>
                {i + 1}
              </span>
            )}
          />
          {page.pages?.signin && (
            <>
              <h3>{tr(lang, namesOf(page))("login")}</h3>
              <Instructions content={page} lang={lang} view="login" />
            </>
          )}
          {page.pages?.signup && (
            <>
              <h3>{tr(lang, namesOf(page))("register")}</h3>
              <Instructions content={page} lang={lang} view="register" />
            </>
          )}
          {page.welcome && <h2>{page.welcome[lang]}</h2>}
          <Information content={page} lang={lang} preview />
        </div>
        <Review t={t} before={live?.data ?? {}} after={data} />
        <Schedule
          t={t}
          working={working}
          draft={
            !stale &&
            !brokenLink &&
            latest?.state === "draft" &&
            latest.data === data
              ? expected_version
              : undefined
          }
        />
        {restore && (
          <p>
            {t("restoreNote")} · v{restore.version}
          </p>
        )}
        {brokenLink && <p role="alert">{t("missingPage")}</p>}
        {stale && <p role="alert">{t("staleEditor")}</p>}
        <div className="row publish-row">
          <button disabled={stale || brokenLink} onClick={() => save(true)}>
            {t("saveDraft")}
          </button>
          <button className="primary" disabled={stale || brokenLink} onClick={() => save(false)}>
            {restore ? t("history") + " " + restore.version : t("publish")}
          </button>
        </div>
      </fieldset>
      <p role="status">{message}</p>
    </section>
  );
}
