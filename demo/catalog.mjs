import { isDeepStrictEqual } from "node:util";
import { demoCurrency } from "./seed.mjs";

const { rate } = demoCurrency;
const definition = {
  name: { he: "מנורת לד בסדנה", en: "Workshop LED" },
  active: true,
  boundary: "electricity",
  rate,
  cap: 500,
  assumptions: "Synthetic measurement · 10 W saved per hour / מדידה מדומה",
  fields: [
    {
      key: "x1",
      label: { en: "Hours of use", he: "שעות שימוש" },
      unit: "h",
      integer: false,
      min: 0.1,
      max: 12,
    },
  ],
  formula: ["*", "x1", 36000],
};
export const starterAction = {
  action_id: "a1000000-0000-4000-8000-000000000001",
  version: 1,
  published: true,
  definition,
  sample: { x1: 1 },
};

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const positive = (n) => typeof n === "number" && Number.isFinite(n) && n > 0;
const text = (v, max = 2000) =>
  typeof v === "string" && v.trim() && v.length <= max;
const currencies = (state) =>
  (state.currencyRates ??= [
    { ...demoCurrency, created_at: "2026-12-18T00:00:00Z" },
  ]);
const catalog = (state) => (state.actions ??= [starterAction]);
export const currentCurrency = (state) => currencies(state)[0];

function calculate(node, variables, depth = 0) {
  if (depth > 10) throw Error("Calculation is too deeply nested");
  if (Number.isFinite(node) && Math.abs(node) <= 1e18) return node;
  if (typeof node === "string" && variables.has(node))
    return variables.get(node);
  if (!Array.isArray(node) || ![3, 5].includes(node.length))
    throw Error("Invalid calculation");
  const [op, ...args] = node;
  const [a, b, yes, no] = args.map((arg) =>
    calculate(arg, variables, depth + 1),
  );
  let value;
  switch (op) {
    case "+":
      value = a + b;
      break;
    case "-":
      value = a - b;
      break;
    case "*":
      value = a * b;
      break;
    case "/":
      value = a / b;
      break;
    case "min":
      value = Math.min(a, b);
      break;
    case "max":
      value = Math.max(a, b);
      break;
    case "if_gt":
      value = a > b ? yes : no;
      break;
    case "if_gte":
      value = a >= b ? yes : no;
      break;
    case "if_eq":
      value = a === b ? yes : no;
      break;
    default:
      throw Error("Unsupported operator");
  }
  if (
    node.length !== (op.startsWith("if_") ? 5 : 3) ||
    !Number.isFinite(value) ||
    Math.abs(value) > 1e18
  )
    throw Error("Invalid calculation result");
  return value;
}

export function rewardPoints(d, joules, rate = demoCurrency.rate) {
  const units = (joules / rate) * 1000;
  return Math.min(
    d.cap,
    (d.rounding === "down" ? Math.floor(units) : Math.round(units)) / 1000,
  );
}

/** 0066: one fixed reward for each approved report, or the points of the energy. */
export const currencyPoints = (rule, d, joules) =>
  rule.fixed ?? rewardPoints(d, joules, rule.rate);

export function actionQuote(d, inputs, currency) {
  if (
    !d ||
    !inputs ||
    !text(d.name?.he, 120) ||
    !text(d.name?.en, 120) ||
    !Array.isArray(d.fields) ||
    d.fields.length < 1 ||
    d.fields.length > 12 ||
    !positive(d.cap) ||
    d.cap > 1e12 ||
    !["electricity", "transport", "thermal"].includes(d.boundary)
  )
    throw Error("Invalid action definition");
  // SQL 0032 permits independent action limits. Only reusable policies (0048)
  // require ordered caps. Approval still checks the applicable UTC windows.
  if (
    (d.dailyCap != null && !validAmount(d.dailyCap)) ||
    (d.weeklyCap != null && !validAmount(d.weeklyCap))
  )
    throw Error("Invalid action reward limits");
  const variables = new Map();
  for (const field of d.fields) {
    const n = inputs[field.key];
    if (
      !/^[a-z][a-z0-9_]{0,23}$/.test(field.key) ||
      variables.has(field.key) ||
      !text(field.label?.he, 120) ||
      !text(field.label?.en, 120) ||
      !Number.isFinite(field.min) ||
      !Number.isFinite(field.max) ||
      field.min < 0 ||
      field.max < field.min ||
      !Number.isFinite(n) ||
      n < field.min ||
      n > field.max ||
      (field.integer && !Number.isInteger(n))
    )
      throw Error("Invalid field or input");
    variables.set(field.key, n);
  }
  for (const c of d.coefficients ?? []) {
    if (
      !/^@\d+$/.test(c.key) ||
      variables.has(c.key) ||
      !Number.isFinite(c.value) ||
      Math.abs(c.value) > 1e18
    )
      throw Error("Invalid coefficient");
    variables.set(c.key, c.value);
  }
  for (const q of d.questions ?? []) {
    const value = inputs[q.key];
    if (q.required && (value == null || value === ""))
      throw Error("Required answer missing");
  }
  const joules = calculate(d.formula, variables);
  if (joules < 0) throw Error("Energy savings must be nonnegative");
  return {
    joules: String(joules),
    points: String(currencyPoints(currency, d, joules)),
    boundary: d.boundary,
    currencyRate: currency.rate,
    currencyVersion: currency.version,
    ...(currency.fixed == null ? {} : { fixedReward: currency.fixed }),
  };
}

export function activeAction(state, id, version) {
  const row = catalog(state).find(
    (row) => row.action_id === id && row.published,
  );
  if (!row?.definition.active || row.version !== version)
    throw Error("Action changed. Reload the catalog.");
  return row;
}

const policies = (state) => (state.catalogRewards ??= []);
const amountKeys = ["rate", "cap", "dailyCap", "weeklyCap"];
const validAmount = (value) =>
  typeof value === "number" &&
  value >= 0.001 &&
  value <= 1e12 &&
  /^\d+(\.\d{1,3})?$/.test(String(value));

function verifyTerms(terms) {
  if (
    !terms ||
    Object.keys(terms).length !== 5 ||
    !amountKeys.every((key) => validAmount(terms[key])) ||
    !["down", "nearest"].includes(terms.rounding) ||
    terms.cap > terms.dailyCap ||
    terms.dailyCap > terms.weeklyCap
  )
    throw Error("Invalid catalog reward");
}

function checkBinding(state, definition) {
  if (
    definition?.rewardPolicy != null &&
    !policies(state).some(
      (row) =>
        row.version === definition.rewardPolicy &&
        [...amountKeys, "rounding"].every(
          (key) => row.terms[key] === definition[key],
        ),
    )
  )
    throw Error("Catalog reward mismatch");
}

export function promoteDraft(state, source, { a, d, inputs }) {
  const links = (state.promotions ??= {});
  const rows = catalog(state);
  if (links[source.id]) {
    const old = rows.find((row) => row.action_id === a && row.version === 1);
    if (
      links[source.id] === a &&
      old &&
      isDeepStrictEqual(old.definition, d) &&
      isDeepStrictEqual(old.sample, inputs)
    )
      return 1;
    throw Error("Discovery already promoted");
  }
  if (
    source.discovery_energy?.outcome !== "approved" ||
    a === source.id ||
    !uuid.test(a) ||
    rows.some((row) => row.action_id === a) ||
    d?.active !== false ||
    !text(d.references) ||
    d.boundary !== source.discovery_energy.boundary
  )
    throw Error("Inactive referenced draft required");
  checkBinding(state, d);
  const preview = actionQuote(d, inputs, currentCurrency(state));
  if (Number(preview.joules) !== Number(source.discovery_energy.joules))
    throw Error("Sample must reproduce approved Discovery energy");
  rows.unshift({
    action_id: a,
    definition: d,
    sample: inputs,
    version: 1,
    published: false,
  });
  links[source.id] = a;
  return 1;
}

export function catalogApi({
  path,
  method,
  query,
  person,
  body,
  state,
  json,
  save,
}) {
  const founder = person?.role === "founder";
  const rpc = (name) => method === "POST" && path === "/rest/v1/rpc/" + name;
  if (method === "GET" && path === "/rest/v1/currency_rates")
    return json(founder ? currencies(state).slice(0, 20) : []);
  if (method === "GET" && path === "/rest/v1/action_versions")
    return json(
      person
        ? catalog(state).filter(
            (row) => (founder && !query.has("published")) || row.published,
          )
        : [],
    );
  if (method === "GET" && path === "/rest/v1/catalog_rewards") {
    const expected = query.get("version");
    return json(
      founder
        ? policies(state)
            .filter((row) => !expected || expected === "eq." + row.version)
            .slice(0, 1)
        : [],
    );
  }
  if (
    (rpc("preview_catalog_reward") || rpc("save_catalog_reward")) &&
    founder
  ) {
    verifyTerms(body.terms);
    if (
      !/^\d+(\.\d{1,12})?$/.test(String(body.joules)) ||
      Number(body.joules) > 1e18
    )
      throw Error("Invalid sample energy");
    const points = currencyPoints(
      currentCurrency(state),
      body.terms,
      Number(body.joules),
    );
    if (rpc("preview_catalog_reward")) return json(String(points));
    const latest = policies(state)[0]?.version ?? 0;
    if (
      body.expected !== latest ||
      body.confirmed == null ||
      Number(body.confirmed) !== points
    )
      throw Error("Stale reward policy or changed preview");
    policies(state).unshift({ version: latest + 1, terms: body.terms });
    save(state);
    return json(latest + 1);
  }
  if (rpc("estimate_action") && person)
    return json(
      actionQuote(
        activeAction(state, body.a, body.v).definition,
        body.inputs,
        currentCurrency(state),
      ),
    );
  if ((rpc("publish_currency") || rpc("set_reward_rule")) && founder) {
    const rate = Number(body.new_rate);
    const history = currencies(state);
    const whole = rpc("set_reward_rule");
    const old = history[0];
    const fixed = whole
      ? body.new_fixed && Number(body.new_fixed)
      : (old.fixed ?? null);
    const per_day = whole ? body.new_per_day : (old.per_day ?? null);
    if (
      body.confirmed !== true ||
      body.expected !== history[0].version ||
      !/^\d{1,13}(\.\d{1,3})?$/.test(String(body.new_rate)) ||
      rate < 0.001 ||
      rate > 1e12 ||
      (fixed !== null && !(fixed >= 0.001 && fixed <= 1e6)) ||
      (per_day !== null &&
        !(Number.isInteger(per_day) && per_day >= 1 && per_day <= 1000)) ||
      (rate === old.rate &&
        fixed === (old.fixed ?? null) &&
        per_day === (old.per_day ?? null))
    )
      throw Error("Invalid rate or stale currency version");
    const version = body.expected + 1;
    history.unshift({
      version,
      rate,
      fixed,
      per_day,
      created_at: new Date().toISOString(),
    });
    save(state);
    return json(version);
  }
  if (rpc("preview_action") && founder) {
    checkBinding(state, body.d);
    return json(actionQuote(body.d, body.inputs, currentCurrency(state)));
  }
  if (rpc("save_action") && founder) {
    const { a, d, inputs, expected_version, publish } = body;
    const rows = catalog(state);
    if (
      !uuid.test(a) ||
      typeof publish !== "boolean" ||
      (rows.find((row) => row.action_id === a)?.version ?? 0) !==
        expected_version
    )
      throw Error("Action changed. Reload the catalog.");
    checkBinding(state, d);
    actionQuote(d, inputs, currentCurrency(state));
    const version = expected_version + 1;
    rows.unshift({
      action_id: a,
      definition: d,
      sample: inputs,
      version,
      published: publish,
    });
    save(state);
    return json(version);
  }
  return false;
}
