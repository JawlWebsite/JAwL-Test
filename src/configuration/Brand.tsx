import type { Language, Settings } from "../core/types";
import { tr } from "../i18n";

export function Brand({
  content,
  lang,
  full,
}: {
  content?: Settings["public"];
  lang: Language;
  full: boolean;
}) {
  const t = tr(lang);
  const logo = { spiral: "◎", leaf: "🌿", sun: "☀" }[
    content?.appearance?.logo ?? "spiral"
  ];
  return (
    <header className="brand">
      <h1>
        <span aria-hidden="true">{logo}</span> {content?.title || "JAwL"}
      </h1>
      {full && (
        <>
          <p>
            <strong>{content?.slogan?.[lang] || t("defaultSlogan")}</strong>
          </p>
          {content?.intro && <p>{content.intro[lang]}</p>}
          {content?.blocks?.map((b, i) =>
            b.type === "heading" ? (
              <h2 key={i}>{b.text[lang]}</h2>
            ) : (
              <p className={b.type} key={i}>
                {b.text[lang]}
              </p>
            ),
          )}
          {content?.faq && (
            <details>
              <summary>{t("faq")}</summary>
              <p>{content.faq[lang]}</p>
            </details>
          )}
        </>
      )}
    </header>
  );
}
