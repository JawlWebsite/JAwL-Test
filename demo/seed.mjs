export const demoCurrency = { version: 1, rate: 1000 };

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

export const photos = [
  {
    key: "workshop-led",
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
  { key: "drying-rack", assessment: "pending", joules: null, points: null },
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
          public: { title: "גינת השקד · Almond Garden" },
        },
      },
    ],
  };
}
