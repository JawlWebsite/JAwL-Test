export const demoCurrency = {
  version: 1,
  rate: 1000,
  fixed: null,
  per_day: null,
};

const names = [
  ["noa", "נועה ברק", "Noa Barak", 0],
  ["yael", "יעל רימון", "Yael Rimon", 45],
  ["amir", "אמיר שקד", "Amir Shaked", 30],
  ["lior", "ליאור גפן", "Lior Gefen", 15],
  ["maya", "מאיה אלון", "Maya Alon", 9],
  ["daniel", "דניאל תמר", "Daniel Tamar", 0],
];

export const people = names.map(([id, he, en, balance], index) => {
  const role = index === 0 ? "founder" : "member";
  const profile = { username: id + "_demo", display_name: he };
  const claims = Buffer.from(
    JSON.stringify({ sub: id, aal: index ? "aal1" : "aal2" }),
  ).toString("base64url");
  return {
    id,
    he,
    en,
    balance,
    profile,
    role,
    token: "e30." + claims + ".demo",
  };
});

// One member has opted in to a read-only shared profile in the synthetic seed.
export const demoProfile = (id) =>
  id === "yael"
    ? { id: "demo-profile-yael", name: { he: "יעל רימון", en: "Yael Rimon" } }
    : undefined;

export const photos = [
  {
    key: "workshop-led",
    member: "yael",
    action: { he: "מנורת לד בסדנה", en: "Workshop LED" },
    joules: "36000",
    points: "36",
  },
  {
    key: "storeroom-led",
    action: { he: "תאורת מחסן חסכונית", en: "Efficient storeroom lighting" },
    joules: "18000",
    points: "18",
  },
  {
    key: "cycle-parking",
    member: "lior",
    assessment: "undetermined",
    joules: null,
    points: null,
    action: { he: "חניה לאופניים בסדנה", en: "Workshop cycle parking" },
  },
  {
    key: "tool-shelf",
    member: "yael",
    assessment: "undetermined",
    joules: null,
    points: null,
    action: { he: "מדף כלים לשימוש חוזר", en: "Shared shelf for reused tools" },
  },
  {
    key: "shade-window",
    member: "maya",
    assessment: "undetermined",
    joules: null,
    points: null,
    action: { he: "הצללת חלון בקיץ", en: "Summer window shading" },
  },
  {
    key: "seedling-water",
    member: "amir",
    assessment: "undetermined",
    joules: null,
    points: null,
    action: {
      he: "השקיית שתילים במים שנאספו",
      en: "Watering seedlings with collected water",
    },
  },
].map((photo) => ({ submitted: "2026-12-18", ...photo }));

export function initialState() {
  return {
    schema: 1,
    versions: [
      {
        version: 1,
        state: "published",
        created_at: "2026-12-18T12:00:00Z",
        data: {
          registration_mode: "approval",
          public: {
            title: "JAwL",
            welcome: {
              he: "ברוכים הבאים לגינת השקד",
              en: "Welcome to Almond Garden",
            },
          },
        },
      },
    ],
  };
}
