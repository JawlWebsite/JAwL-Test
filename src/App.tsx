import { presentation, options } from "./configuration/appearance";
import { Spiral } from "./spiral/Spiral";
import "./style.css";
import { lazy, Suspense } from "react";
const Home = lazy(async () => ({
  default: (await import("./member/Home")).Home,
}));
import { Auth, Reset } from "./auth/Forms";
import { finishRedirect } from "./auth/callback";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Brand, Information } from "./configuration/Brand";
import type { Settings, Language } from "./core/types";
import { sb, C, must } from "./api";
import type { Session } from "@supabase/supabase-js";
import { tr } from "./i18n";
import { appTitle, namesOf } from "./core/name";
function usePreference<T extends string>(name: string, allowed: readonly T[]) {
  const key = "jawl:" + C + ":" + name;
  const [value, set] = useState<T | undefined>(() => {
    try {
      const saved = localStorage.getItem(key);
      return allowed.find((option) => option === saved);
    } catch {
      return undefined;
    }
  });
  function choose(next?: string) {
    const choice = allowed.find((option) => option === next);
    set(choice);
    try {
      if (choice) localStorage.setItem(key, choice);
      else localStorage.removeItem(key);
    } catch {
      // Private browsing can block storage. The current view still works.
    }
  }
  return [value, choose] as const;
}
function App() {
  const [language, setLang] = usePreference<Language>("language", ["he", "en"]);
  const [theme, setTheme] = usePreference("scheme", options.scheme);
  const [session, setSession] = useState<Session | null>(null),
    [reset, setReset] = useState(false);
  const [page, setPage] = useState<Settings["public"]>();
  const lang = language ?? (page?.appearance?.language === "en" ? "en" : "he");
  const scheme = theme ?? page?.appearance?.scheme ?? options.scheme[0];
  const [initialized, setInitialized] = useState(false);
  const [badLink, setBadLink] = useState(false);
  const [bell, placeBell] = useState<HTMLElement | null>(null);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((config) => {
        setPage(config?.public);
        document.title = appTitle(config?.public?.title);
      })
      .catch(() => setPage(undefined));
    const { data } = sb.auth.onAuthStateChange((e, s) => {
      if (e === "PASSWORD_RECOVERY") setReset(true);
      setSession(s);
    });
    finishRedirect()
      .catch(() => setBadLink(true))
      .finally(() => {
        sb.auth.getSession().then((r) => {
          setSession(r.data.session);
          setInitialized(true);
        });
      });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.scheme = scheme;
  }, [scheme]);
  const t = tr(lang, namesOf(page));
  return (
    <main
      className={session && !reset ? "shell-member" : "shell-guest"}
      {...presentation({ ...page?.appearance, scheme })}
    >
      <div className="preferences">
        {session && !reset && <span className="bell-place" ref={placeBell} />}
        <button
          className="locale"
          onClick={() => setLang(lang === "he" ? "en" : "he")}
        >
          {lang === "he" ? "English" : "עברית"}
        </button>
        <select
          aria-label={t("browserTheme")}
          value={theme ?? ""}
          onChange={(e) => setTheme(e.target.value)}
        >
          <option value="">{t("communityTheme")}</option>
          {options.scheme.map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </select>
        {(language || theme) && (
          <button
            type="button"
            onClick={() => {
              setLang();
              setTheme();
            }}
          >
            {t("useDefaults")}
          </button>
        )}
      </div>
      <Brand
        content={page}
        lang={lang}
        full={initialized && !session && !reset}
      />
      {badLink && <p role="alert">{t("badLink")}</p>}
      {!initialized ? null : reset ? (
        <Reset t={t} done={() => setReset(false)} />
      ) : session ? (
        <Suspense fallback={null}>
          <Home
            key={session.user.id}
            t={t}
            user={session.user}
            bell={bell}
          />
        </Suspense>
      ) : (
        <>
          <Spiral
            key={JSON.stringify(page?.navigation)}
            t={t}
            nav={page?.navigation}
          />
          <Auth t={t} />
        </>
      )}
      <Information content={page} lang={lang} />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => console.warn("Service worker unavailable"));
  });
}
