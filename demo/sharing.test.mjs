import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { starterAction } from "./catalog.mjs";
import { demoConfig } from "./vite.config.mjs";

// New reports start shared with members. The member's own choice always wins.
const port = 4189,
  origin = "http://127.0.0.1:" + port;
const photo = fileURLToPath(
  new URL("./photos/workshop-led.jpg", import.meta.url),
);
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "sharing-"));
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
// Newest first.
const saved = async () =>
  JSON.parse(await readFile(resolve(directory, "state.json"), "utf8"))
    .reports ?? [];

test("a new report preselects members, keeps an opt-out and never preselects guests", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  await page.goto(origin);
  await page.locator(".locale").click();
  await page.locator("aside select").selectOption("yael");
  await page.locator("[data-tab=report]").click();
  const pane = page.locator(".catalog-estimate");
  const action = pane.getByLabel("Action", { exact: true });
  const members = pane.getByLabel("Allow sharing with members");
  const guests = pane.getByLabel("Also allow guest viewing");
  const audience = pane.locator(".audience");
  const estimate = async (hours) => {
    await pane.getByLabel("Hours of use · h", { exact: true }).fill(hours);
    await pane.getByRole("button", { name: "Calculate estimate" }).click();
    await expect(audience).toBeVisible();
  };
  const send = async () => {
    await pane.getByLabel("Required proof photo").setInputFiles(photo);
    await pane.getByRole("button", { name: "Submit for review" }).click();
    await expect(
      pane.getByText("Submitted for review", { exact: true }),
    ).toBeVisible();
    const rows = await saved();
    return rows
      .map((r) => [r.share_members, r.share_guests, r.photo_approved === true])
      .at(0);
  };
  await action.selectOption(starterAction.action_id);
  await estimate("1");
  await expect(members).toBeChecked();
  await expect(guests).not.toBeChecked();
  await expect(audience).toHaveText("Sharing consent · Members only");

  // Opting out survives a new estimate and choosing the action again.
  await members.uncheck();
  await expect(guests).toBeDisabled();
  await expect(audience).toHaveText("Sharing consent · Private proof");
  await estimate("2");
  await expect(members).not.toBeChecked();
  await action.selectOption("");
  await action.selectOption(starterAction.action_id);
  await estimate("1");
  await expect(members).not.toBeChecked();
  assert.deepEqual(await send(), [false, false, false]);
  const [first] = await saved();

  // The next report starts from the default again, without guests.
  await estimate("2");
  await expect(members).toBeChecked();
  await guests.check();
  await expect(audience).toHaveText("Sharing consent · Guests included");
  await action.selectOption("");
  await action.selectOption(starterAction.action_id);
  await estimate("2");
  await expect(guests).not.toBeChecked();
  // Consent is not publication: the photo still waits for the Founder.
  assert.deepEqual(await send(), [true, false, false]);
  // The earlier private report is untouched.
  assert.deepEqual((await saved())[1], first);

  // Discoveries follow the same default.
  const discovery = page.locator(".discoveries");
  if (!(await discovery.evaluate((element) => element.open)))
    await discovery.locator(":scope > summary").click();
  await expect(
    discovery.getByLabel("Allow sharing with members"),
  ).toBeChecked();
  await expect(
    discovery.getByLabel("Also allow guest viewing"),
  ).not.toBeChecked();
  await expect(discovery.locator(".audience")).toHaveText(
    "Sharing consent · Members only",
  );
});
