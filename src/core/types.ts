import type { User } from "@supabase/supabase-js";
import type { tr } from "../i18n";

export type Language = "he" | "en";
export type Copy = Record<Language, string>;
export type Screen = { t: ReturnType<typeof tr> };
export type ActionScreen = Screen & { done: () => void | Promise<void> };
export type AccountScreen = Screen & { user: User };
export type Membership = {
  status: "pending" | "active" | "rejected" | "suspended";
  role: "founder" | "member";
  welcomed_at: string | null;
};
export type Method = "username" | "email" | "google";
export type RegistrationMode =
  "approval" | "open" | "invite" | "invite_open" | "closed";
export type Settings = {
  registration_mode?: RegistrationMode;
  methods?: Partial<Record<Method, boolean>>;
  name?: string;
  public?: Partial<
    Record<"rules" | "privacy" | "intro" | "welcome" | "slogan" | "faq", Copy>
  > & {
    title?: string;
    points?: string;
    appearance?: Appearance;
    blocks?: Block[];
    pages?: Partial<Record<PageId, Copy>>;
    navigation?: Navigation;
  };
  members?: { announcement?: Copy; title?: string };
};
export interface Version {
  version: number;
  state: "draft" | "published" | "retired";
  created_at: string;
  data: Settings;
}
export type RegistrationSettings = Settings & { version?: number };
export type Appearance = {
  palette?: "forest" | "earth" | "ocean";
  accent?: "matchPalette" | "ochre" | "plum";
  scheme?: "device" | "light" | "dark";
  typeface?: "sans" | "serif";
  textSize?: "standard" | "largeText" | "extraLarge";
  menu?: "menuByRole" | "menuSide" | "menuTop";
  logo?: "spiral" | "leaf" | "sun" | "own";
  logoImage?: string;
  language?: Language;
};
export const infoPages = ["about", "how", "help", "calculations"] as const;
export const pageIds = [...infoPages, "signin", "signup", "footer"] as const;
export type InfoPage = (typeof infoPages)[number];
export type PageId = (typeof pageIds)[number];
export type Block =
  | { type: "heading" | "paragraph" | "card"; text: Copy }
  | { type: "divider" }
  | { type: "faqEntry"; text: Copy; answer: Copy }
  | { type: "internalLink" | "pageButton"; text: Copy; target: InfoPage };
export type ModuleId =
  "spiral" | "report" | "wallet" | "governance" | "community" | "account";
export type Tab = { id: ModuleId; icon: string; label: Copy; visible: boolean };
export type Navigation = {
  tabs: Tab[];
  home: ModuleId;
  layout: "grid" | "spiral";
  scale: number;
  thumbnail?: number;
  spacing?: number;
  background?: "garden" | "sky" | "plain";
};
