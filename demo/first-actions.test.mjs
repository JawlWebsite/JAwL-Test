import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { actionQuote, currentCurrency } from "./catalog.mjs";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

// The first actions the Founder approved (docs/DECISIONS.md, docs/proposals/launch-texts.md).
const port = 4193,
  origin = "http://127.0.0.1:" + port;
const approved = {
  airDrying: [5040, 5040],
  ecoWash: [900, 900],
  coldWash: [1800, 1800],
  wash30: [900, 900],
  walkOrCycleTrip: [2000, 20000],
  dryerHeatPump: [3600, 7200],
  measuredPower: [3600, 18000],
};
const actions = JSON.parse(
  await readFile(new URL("../src/energy/catalog.json", import.meta.url)),
);
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "first-actions-"));
  await writeFile(
    resolve(directory, "state.json"),
    JSON.stringify(initialState()),
  );
  server = await createServer({
    ...demoConfig({ port, directory }),
    configFile: false,
    logLevel: "silent",
  });
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
});
after(async () => {
  await browser?.close();
  await server?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});

const size = (page, bytes) =>
  page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/jpeg;base64," + data;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, bytes.toString("base64"));

test("the first actions carry the approved numbers and never reach the cap", () => {
  const currency = currentCurrency(initialState());
  assert.deepEqual(Object.keys(actions), [
    ...Object.keys(approved),
    "promoteIdea",
  ]);
  // Approved without a measured saving: only a fixed reward pays for it.
  const { sample: one, ...idea } = actions.promoteIdea;
  assert.equal(actionQuote(idea, one, currency).joules, "0");
  assert.equal(actionQuote(idea, one, { ...currency, fixed: 1 }).points, "1");
  for (const [key, [unit, most]] of Object.entries(approved)) {
    const { sample, ...d } = actions[key];
    const points = (x1) =>
      Number(actionQuote(d, { ...sample, x1 }, currency).points);
    assert.equal(d.cap, 20000, key);
    assert.equal(points(1), unit, key);
    assert.equal(points(d.fields[0].max), most, key);
    if (d.questions)
      assert.throws(() => actionQuote(d, { x1: 1 }, currency), key);
  }
});

test("the Founder publishes a first action from Studio and only then members see it", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 900 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(origin);
  await page.locator(".locale").click();
  const identity = page.locator("aside select");
  const name = "Walking or cycling instead of driving";
  const catalog = page.locator(".quick-report");
  const choices = catalog.getByLabel("Action", { exact: true });
  const member = async () => {
    await identity.selectOption("yael");
    await page.locator("[data-tab=report]").click();
    await expect(choices).toBeVisible();
  };
  await member();
  await expect(choices).not.toContainText(name);

  await identity.selectOption("noa");
  await page.locator('.founder-jump a[href="#founder-energy"]').click();
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("walkOrCycleTrip");
  await expect(editor.getByLabel("Action · en")).toHaveValue(name);
  // It opens with a daily limit equal to the cap per report.
  await expect(editor.getByLabel("Daily jAwL limit")).toHaveValue("20000");
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "10 MJ · 2.78 kWh",
    "10,000 jAwL",
  ]);
  await editor.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    editor.getByRole("combobox", { name: "Action", exact: true }),
  ).toContainText(name + " · v1 · Published");

  await member();
  await choices.selectOption({ label: "🚲 " + name });
  // A photo can be seen, replaced and removed before it is sent.
  const file = catalog.locator("input[type=file]");
  const send = catalog.getByRole("button", { name: "Submit for review" });
  const pick = (name) => resolve("demo/photos", name);
  await file.setInputFiles({
    name: "b.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("x"),
  });
  await expect(catalog.getByRole("alert")).toContainText("JPEG, PNG or WebP");
  await expect(send).toBeDisabled();
  await file.setInputFiles(pick("cycle-parking.jpg"));
  await expect(catalog.getByRole("alert")).toHaveCount(0);
  const preview = catalog.locator(".chosen-photo img");
  const shown = await preview.getAttribute("src");
  await catalog.getByRole("button", { name: "Remove" }).click();
  await expect(preview).toHaveCount(0);
  await expect(send).toBeDisabled();
  await file.setInputFiles(pick("cycle-parking.jpg"));
  const chooser = page.waitForEvent("filechooser");
  await catalog.getByRole("button", { name: "Replace" }).click();
  await (await chooser).setFiles(pick("tool-shelf.jpg"));
  await expect(preview).toBeVisible();
  assert.notEqual(await preview.getAttribute("src"), shown);
  await catalog.getByLabel("Notes (optional)").fill("To the market");
  // Only the approved parts are on the form.
  await expect(catalog.locator("select, textarea, input")).toHaveCount(7);
  // The distance is asked, within the range of the action.
  const distance = catalog.getByLabel("Distance of the avoided car trip · km");
  await expect(distance).toHaveValue("");
  await expect(send).toBeDisabled();
  await distance.fill("11");
  await expect(send).toBeDisabled();
  await distance.fill("4");
  // The member reads what is stated before sending.
  const counted = catalog.locator(".counted");
  await expect(counted.locator("li")).toHaveText([
    "The action or result is visible",
  ]);
  // A photo that was sent before is named as the reason, and nothing typed is lost.
  await page.route(
    "**/rpc/submit_report",
    (route) =>
      route.fulfill({ status: 400, json: { message: "proof unavailable" } }),
    { times: 1 },
  );
  await send.click();
  await expect(catalog.getByRole("alert")).toContainText("not sent before");
  await expect(distance).toHaveValue("4");
  await file.setInputFiles(pick("tool-shelf.jpg"));
  if (process.env.SHOTS)
    await catalog.screenshot({ path: process.env.SHOTS + "/distance.png" });
  await send.click();
  await expect(
    catalog.getByText("Submitted for review", { exact: true }),
  ).toBeVisible();
  const state = JSON.parse(await readFile(resolve(directory, "state.json")));
  const row = state.reports.at(0);
  assert.equal(row.description, "To the market");
  assert.equal(row.estimate.points, "8000");
  assert.deepEqual(row.inputs, { x1: 4, _photoActivity: true });
  const sent = Buffer.from(state.uploads[row.proof].jpeg, "base64");
  const own = await readFile(pick("tool-shelf.jpg"));
  assert.deepEqual(await size(page, sent), await size(page, own));

  // The Founder approves the exact sum.
  await identity.selectOption("noa");
  await page.locator('.founder-jump a[href="#founder-review"]').click();
  const report = page.locator(".report-queue article").first();
  if (!(await report.isVisible()))
    await page.locator(".report-queue > summary").click();
  await expect(report.locator(".amounts dd")).toHaveText([
    "8 MJ · 2.22 קוט״ש",
    "8,000 jAwL",
  ]);
  await report.getByRole("button", { name: "Approved", exact: true }).click();
  await expect(page.locator(".report-queue article")).toHaveCount(0);
});

test("the short form adds an action with a category and a weekly limit", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.locator(".locale").click();
  const as = (id) => page.locator("aside select").selectOption(id);
  await as("noa");
  await page.locator('.founder-jump a[href="#founder-energy"]').click();
  const form = page.locator(".quick-action");
  await form.locator(":scope > summary").click();
  const publish = form.getByRole("button", { name: "Publish" });
  const name = form.getByLabel("Name of the action", { exact: true });
  await expect(publish).toBeDisabled();
  await form.getByLabel("Start from").selectOption("promoteIdea");
  await expect(name).toHaveValue("Promoting the jAwL idea");
  await expect(form.getByLabel("Category")).toHaveValue("אחר");
  // Without a fixed reward such an action would earn nothing.
  await publish.click();
  await expect(form.getByRole("alert")).toContainText("earns nothing");
  assert.equal(dialogs.length, 0);

  const file = resolve(directory, "state.json");
  const reward = page.locator(".currencyPolicy");
  if (!(await reward.getByRole("combobox").first().isVisible()))
    await reward.locator("summary").first().click();
  await reward.getByRole("combobox").first().selectOption("fixed");
  await reward.getByRole("button", { name: "Publish", exact: true }).click();
  await expect
    .poll(
      async () =>
        JSON.parse(await readFile(file)).currencyRates?.[0].fixed ?? 0,
    )
    .toBeGreaterThan(0);

  dialogs.length = 0;
  await form.getByLabel("How often can it be rewarded?").selectOption("2");
  if (process.env.SHOTS)
    await form.screenshot({ path: process.env.SHOTS + "/quick-en.png" });
  await publish.click();
  await expect(form.getByRole("status")).toHaveText("The action is published");
  assert.match(dialogs[0], /1 jAwL · No measured saving/);
  // A new one in one language only.
  await name.fill("Helping a neighbour");
  await form.getByLabel("What to photograph", { exact: true }).fill("The work");
  await publish.click();
  await expect(form.getByRole("status")).toBeVisible();
  const saved = JSON.parse(await readFile(file)).actions;
  const by = (en) => saved.find((x) => x.definition.name.en === en);
  const idea = by("Promoting the jAwL idea");
  assert.deepEqual(
    [idea.definition.cap, idea.definition.dailyCap, idea.definition.weeklyCap],
    [1, 1, 2],
  );
  assert.equal(idea.definition.name.he, "קידום הרעיון הג'אולי");
  const own = by("Helping a neighbour").definition;
  assert.equal(own.name.he, "Helping a neighbour");
  assert.equal(own.guide.category.en, "Other");
  assert.equal("weeklyCap" in own, false);
  // The full editor knows it at once, and members can report it.
  await page.locator(".designer > summary").click();
  await expect(
    page
      .locator(".designer")
      .getByRole("combobox", { name: "Action", exact: true }),
  ).toContainText("Helping a neighbour · v1 · Published");
  await as("yael");
  await page.locator("[data-tab=report]").click();
  await expect(
    page.locator(".quick-report").getByLabel("Action", { exact: true }),
  ).toContainText("Promoting the jAwL idea");
});
