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
    appearance?: Appearance;
    blocks?: Block[];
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
  logo?: "spiral" | "leaf" | "sun";
  language?: Language;
};
export type Block = { type: "heading" | "paragraph" | "card"; text: Copy };
export type ModuleId =
  "spiral" | "report" | "wallet" | "governance" | "account";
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
