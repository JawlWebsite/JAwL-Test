import type { Appearance } from "../core/types";

// First choice in each list is the fallback for earlier publications. The server
// accepts the same lists, see valid_settings in 0060_studio_options.sql.
export const options = {
  palette: ["forest", "earth", "ocean"],
  accent: ["matchPalette", "ochre", "plum"],
  scheme: ["dark", "light", "device"],
  typeface: ["sans", "serif"],
  textSize: ["standard", "largeText", "extraLarge"],
  menu: ["menuByRole", "menuSide", "menuTop"],
} as const;
export const appearanceKeys = Object.keys(options) as (keyof typeof options)[];

export function presentation(a: Appearance = {}) {
  return {
    "data-palette": a.palette ?? options.palette[0],
    "data-accent": a.accent ?? options.accent[0],
    "data-scheme": a.scheme ?? options.scheme[0],
    "data-typeface": a.typeface ?? options.typeface[0],
    "data-text-size": a.textSize ?? options.textSize[0],
    "data-menu": a.menu ?? options.menu[0],
  };
}
