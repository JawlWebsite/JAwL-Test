import {
  infoPages,
  type Block,
  type Language,
  type Settings,
} from "../core/types";
import { tr } from "../i18n";
import { NAME, appTitle } from "../core/name";

type PageProps = {
  content?: Settings["public"];
  lang: Language;
  preview?: boolean;
};

function pageId(id: string, preview?: boolean) {
  return (preview ? "preview-" : "page-") + id;
}

export function Information({ content, lang, preview }: PageProps) {
  const pages = content?.pages;
  if (!pages) return null;
  const t = tr(lang);
  return (
    <footer className="information">
      {infoPages.map(
        (id) =>
          pages[id] && (
            <details key={id} id={pageId(id, preview)}>
              <summary>{t(id)}</summary>
              <p>{pages[id][lang]}</p>
            </details>
          ),
      )}
      {pages.footer && <p>{pages.footer[lang]}</p>}
    </footer>
  );
}

export function Instructions({
  content,
  lang,
  view,
}: PageProps & { view: string }) {
  const text =
    view === "register"
      ? content?.pages?.signup
      : view === "login"
        ? content?.pages?.signin
        : undefined;
  return text ? <p className="instructions">{text[lang]}</p> : null;
}

function LandingBlock({
  block: b,
  content,
  lang,
  preview,
}: PageProps & { block: Block }) {
  switch (b.type) {
    case "divider":
      return <hr />;
    case "heading":
      return <h2>{b.text[lang]}</h2>;
    case "faqEntry":
      return (
        <details>
          <summary>{b.text[lang]}</summary>
          <p>{b.answer[lang]}</p>
        </details>
      );
    case "internalLink":
    case "pageButton": {
      if (!content?.pages?.[b.target]) return null;
      const id = pageId(b.target, preview);
      return (
        <p>
          <a
            className={b.type}
            href={"#" + id}
            onClick={() => {
              const section = document.getElementById(id);
              if (section instanceof HTMLDetailsElement) {
                section.open = true;
                section.querySelector("summary")?.focus();
              }
            }}
          >
            {b.text[lang]}
          </a>
        </p>
      );
    }
    default:
      return <p className={b.type}>{b.text[lang]}</p>;
  }
}

export function Brand({
  content,
  lang,
  full,
  preview,
}: PageProps & { full: boolean }) {
  const t = tr(lang);
  const title = appTitle(content?.title);
  // "spiral" is the stored name of the default logo, now the coin
  // drawn by ops/logo.mjs.
  // A community with another title shows that title instead.
  const symbol = { spiral: undefined, leaf: "🌿", sun: "☀" }[
    content?.appearance?.logo ?? "spiral"
  ];
  return (
    <header className="brand">
      <h1>
        {symbol && <span aria-hidden="true">{symbol}</span>}
        {!symbol && title === NAME ? (
          <img
            className="coin"
            src={
              import.meta.env.BASE_URL + (full ? "jawl.svg" : "jawl-small.svg")
            }
            alt={NAME}
          />
        ) : (
          title
        )}
      </h1>
      {full && (
        <>
          <p>
            <strong>{content?.slogan?.[lang] || t("defaultSlogan")}</strong>
          </p>
          {content?.intro && <p>{content.intro[lang]}</p>}
          {content?.blocks?.map((b, i) => (
            <LandingBlock
              key={i}
              block={b}
              lang={lang}
              content={content}
              preview={preview}
            />
          ))}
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
