import type { Copy } from "./types";

/** How the name is written everywhere on the site. Change it only here. */
export const NAME = "jAwL";
/**
 * The name as saved in the database, where rewards and balances are found by
 * it. Compare with it, but never show it. It must not change.
 */
export const SAVED_NAME = "JAwL";

/** Saved texts and currency symbols, as shown. */
export const named = (text: string) => text.replaceAll(SAVED_NAME, NAME);
export const namedCopy = ({ he, en }: Copy): Copy => ({
  he: named(he),
  en: named(en),
});
/** The community's own title, or the name when it has none. */
export const appTitle = (title?: string) =>
  !title || title === SAVED_NAME ? NAME : title;
