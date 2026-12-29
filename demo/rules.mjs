import { readFileSync } from "node:fs";

// The demo reads the same definitions the database gets, so there is no second copy.
const blocks = ["0056_knowledge", "0057_reuse"].flatMap((name) =>
  [
    ...readFileSync(
      new URL("../supabase/migrations/" + name + ".sql", import.meta.url),
      "utf8",
    ).matchAll(/\$json\$(.*?)\$json\$/gs),
  ].map((x) => JSON.parse(x[1])),
);
export const ruleAreas = Object.fromEntries(
  ["forum", "knowledge", "reuse"].map((area, i) => [
    area,
    { fields: blocks[2 * i], defaults: blocks[2 * i + 1] },
  ]),
);

const copy = (x, max) =>
  ["he", "en"].every(
    (l) => typeof x?.[l] === "string" && x[l].trim() && x[l].length <= max,
  );
const checks = {
  switch: (v) => typeof v === "boolean",
  who: (v) => ["members", "threshold", "founder"].includes(v),
  choice: (v, f) => f.options.some((x) => x.value === v),
  number: (v, f) => v >= f.min && v <= f.max,
  whole: (v, f) => Number.isInteger(v) && v >= f.min && v <= f.max,
  text: (v, f) => copy(v, f.max),
  names: (v, f) =>
    v?.length >= 1 && v.length <= f.max && v.every((x) => copy(x, 60)),
};
export const validRules = (area, data) =>
  !!ruleAreas[area]?.fields.every((f) =>
    data?.[f.key] === undefined ? f.optional : checks[f.type](data[f.key], f),
  );
export const rulesFor = (saved, area) =>
  saved.find((r) => r.area === area) ?? {
    version: 0,
    data: ruleAreas[area].defaults,
  };
