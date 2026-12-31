import {
  infoPages,
  type Block,
  type Language,
  type Settings,
} from "../core/types";
import { tr } from "../i18n";
import { OwnLogo } from "./Logo";
import { NAME, namesOf } from "../core/name";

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
  const t = tr(lang, namesOf(content));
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
  corner,
}: PageProps & {
  full: boolean;
  /** Receives the place over the logo where a member's menu is drawn. */
  corner?: (place: HTMLElement | null) => void;
}) {
  const t = tr(lang, namesOf(content));
  const title = namesOf(content).app;
  // "spiral" is the stored name of the default logo, now the coin
  // drawn by ops/logo.mjs.
  // A community with another title shows that title instead.
  const { logo = "spiral", logoImage } = content?.appearance ?? {};
  const symbol = { spiral: undefined, own: undefined, leaf: "🌿", sun: "☀" }[
    logo
  ];
  const plain = title === NAME;
  const coin = (
    <img
      className="coin"
      src={import.meta.env.BASE_URL + (full ? "jawl.svg" : "jawl-small.svg")}
      alt={NAME}
    />
  );
  return (
    <header className="brand">
      <h1>
        {symbol && <span aria-hidden="true">{symbol}</span>}
        {logo === "own" && logoImage ? (
          <>
            <OwnLogo
              key={logoImage}
              id={logoImage}
              name={plain ? NAME : ""}
              missing={plain ? coin : null}
            />
            {!plain && title}
          </>
        ) : !symbol && plain ? (
          coin
        ) : (
          title
        )}
      </h1>
      {corner && <div ref={corner} />}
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
