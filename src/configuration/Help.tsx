import { useEffect, useRef, useState } from "react";
import type { Language, Screen, Settings } from "../core/types";
import { TabIcon, defaultNavigation, withCommunity } from "./Navigation";

type Props = Screen & {
  content?: Settings["public"];
  lang: Language;
  guest: boolean;
};

/** A question mark in the header. The Studio page "Help" replaces the built-in text. */
export function Help(props: Props) {
  const { t } = props;
  const [shown, show] = useState(false);
  return (
    <>
      <button
        type="button"
        className="help-button"
        aria-label={t("help")}
        title={t("help")}
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        ?
      </button>
      {shown && <Message {...props} close={() => show(false)} />}
    </>
  );
}

function Message({
  t,
  content,
  lang,
  guest,
  close,
}: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => modal.current?.showModal(), []);
  const own = content?.pages?.help?.[lang];
  const { tabs } = withCommunity(content?.navigation ?? defaultNavigation);
  return (
    <dialog
      ref={modal}
      onClose={close}
      className="help"
      aria-labelledby="help-title"
      // The dialog itself is hit only outside its content.
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div>
        <h2 id="help-title">{t("helpTitle")}</h2>
        {own ? (
          <p className="help-own">{own}</p>
        ) : (
          <>
            {guest && <p>{t("helpGuest")}</p>}
            <ul>
              {tabs
                .filter((tab) => tab.visible)
                .map((tab) => (
                  <li key={tab.id}>
                    <TabIcon tab={tab} />
                    <p>
                      <strong>{tab.label[lang]}</strong> {t("help_" + tab.id)}
                    </p>
                  </li>
                ))}
            </ul>
          </>
        )}
        <button
          className="primary"
          autoFocus
          onClick={() => modal.current?.close()}
        >
          {t("helpDone")}
        </button>
      </div>
    </dialog>
  );
}
