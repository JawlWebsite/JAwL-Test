import { presentation } from "./configuration/appearance";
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
import type { Settings } from "./core/types";
import { sb, C, must } from "./api";
import type { Session } from "@supabase/supabase-js";
import { tr } from "./i18n";
function App() {
  const [lang, setLang] = useState<"he" | "en">("he"),
    [session, setSession] = useState<Session | null>(null),
    [reset, setReset] = useState(false);
  const [page, setPage] = useState<Settings["public"]>();
  const [initialized, setInitialized] = useState(false);
  const [badLink, setBadLink] = useState(false);
  useEffect(() => {
    must(sb.rpc("read_config", { c: C }))
      .then((config) => {
        setPage(config?.public);
        if (config?.public?.appearance?.language === "en") setLang("en");
        document.title = config?.public?.title || "JAwL";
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
    document.documentElement.dataset.scheme =
      page?.appearance?.scheme ?? "device";
  }, [page?.appearance?.scheme]);
  const t = tr(lang);
  return (
    <main {...presentation(page?.appearance)}>
      <button
        className="locale"
        onClick={() => setLang(lang === "he" ? "en" : "he")}
      >
        {lang === "he" ? "English" : "עברית"}
      </button>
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
          <Home key={session.user.id} t={t} user={session.user} />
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
