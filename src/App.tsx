import "./style.css";
import { Home } from "./member/Home";
import { Auth, Reset } from "./auth/Forms";
import { finishRedirect } from "./auth/callback";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { sb } from "./api";
import type { Session } from "@supabase/supabase-js";
import { tr } from "./i18n";
function App() {
  const [lang, setLang] = useState<"he" | "en">("he"),
    [session, setSession] = useState<Session | null>(null),
    [reset, setReset] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [badLink, setBadLink] = useState(false);
  useEffect(() => {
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
  const t = tr(lang);
  return (
    <main>
      <button
        className="locale"
        onClick={() => setLang(lang === "he" ? "en" : "he")}
      >
        {lang === "he" ? "English" : "עברית"}
      </button>
      <h1>JAwL</h1>
      {badLink && <p role="alert">{t("badLink")}</p>}
      {!initialized ? null : reset ? (
        <Reset t={t} done={() => setReset(false)} />
      ) : session ? (
        <Home key={session.user.id} t={t} user={session.user} />
      ) : (
        <Auth t={t} />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
