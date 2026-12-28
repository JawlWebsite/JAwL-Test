import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { actionQuote, currentCurrency } from "./catalog.mjs";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

// The first actions the Founder approved on 2026-12-27 and 2026-12-28 (docs/DECISIONS.md).
const port = 4193,
  origin = "http://127.0.0.1:" + port;
const approved = {
  dryerElement: [9720, 19440],
  dryerHeatPump: [3600, 7200],
  coldWash: [1800, 3600],
  walkOrCycleTrip: [2000, 20000],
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

test("the first actions carry the approved numbers and never reach the cap", () => {
  const currency = currentCurrency(initialState());
  assert.deepEqual(Object.keys(actions), Object.keys(approved));
  for (const [key, [unit, most]] of Object.entries(approved)) {
    const { sample, ...d } = actions[key];
    const points = (x1) =>
      Number(actionQuote(d, { ...sample, x1 }, currency).points);
    assert.equal(d.cap, 20000, key);
    assert.equal(points(1), unit, key);
    assert.equal(points(d.fields[0].max), most, key);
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
  const catalog = page.locator(".catalog-estimate");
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
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "10,000,000 J",
    "10,000 jAwL",
  ]);
  await editor.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    editor.getByRole("combobox", { name: "Action", exact: true }),
  ).toContainText(name + " · v1 · Published");

  await member();
  await choices.selectOption({ label: "🚲 " + name });
  await catalog.getByLabel("Distance of the avoided car trip · km").fill("4");
  const estimate = catalog.getByRole("button", { name: "Calculate estimate" });
  await expect(estimate).toBeDisabled();
  await catalog
    .getByLabel(/petrol or diesel car, not a hybrid or electric one/)
    .check();
  await estimate.click();
  await expect(catalog.locator(".quote dd")).toHaveText([
    "8,000,000 J",
    "8,000 jAwL",
  ]);
});
