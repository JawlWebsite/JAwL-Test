import type { Copy, Screen, Settings } from "./types";

/** The name of the app and of its points until the Founder chooses others in Studio. */
export const NAME = "jAwL";
/**
 * The name as saved in the database, where rewards and balances are found by
 * it. Compare with it, but never show it. It must not change.
 */
export const SAVED_NAME = "JAwL";

/** The community's own title, or the name when it has none. */
export const appTitle = (title?: string) =>
  !title || title === SAVED_NAME ? NAME : title;
/** What the texts of the site call the app and the points. */
export const namesOf = (page?: Settings["public"]) => ({
  app: appTitle(page?.title),
  points: page?.points || NAME,
});
export type Names = ReturnType<typeof namesOf>;

/** Texts and currency symbols from the database, as shown. */
export const named = (t: Screen["t"], text: string) =>
  text.replaceAll(SAVED_NAME, () => t("pointsName"));
export const namedCopy = (t: Screen["t"], { he, en }: Copy): Copy => ({
  he: named(t, he),
  en: named(t, en),
});
