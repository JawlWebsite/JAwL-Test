import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { starterAction } from "./catalog.mjs";
import { initialState, people } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4214,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "credit-"));
  const state = initialState();
  const { definition } = starterAction;
  state.actions = [
    { ...starterAction, definition: { ...definition, dailyCap: 200 } },
  ];
  await writeFile(resolve(directory, "state.json"), JSON.stringify(state));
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

test("the Founder credits a member for an action, once and in the open", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.locator(".locale").click();
  const as = (id) => page.locator("aside select").selectOption(id);
  const balance = async () => {
    await page.locator("button[data-tab=wallet]").click();
    return parseFloat(
      await page.locator(".wallet .balance").first().innerText(),
    );
  };
  await as("yael");
  const before = await balance();

  await as("noa");
  await page.locator('.founder-jump a[href="#founder-members"]').click();
  const form = page.locator(".credit-member");
  await form.locator("summary").first().click();
  const calculate = async (hours) => {
    await form
      .getByLabel("Hours of use · h", { exact: true })
      .fill(String(hours));
    await form.getByRole("button", { name: "Calculate estimate" }).click();
    await expect(form.getByRole("combobox", { name: "Member" })).toBeVisible();
  };
  await form
    .getByLabel("Action", { exact: true })
    .selectOption(starterAction.action_id);
  await calculate(2);
  const member = form.getByRole("combobox", { name: "Member" });
  const credit = form.getByRole("button", { name: "Credit the member" });
  // Only other members can be chosen, and every part is needed.
  await expect(member.locator('option[value="noa"]')).toHaveCount(0);
  await expect(member.locator('option[value="yael"]')).toHaveCount(1);
  await expect(credit).toBeDisabled();
  await member.selectOption("yael");
  await form.getByLabel("What you saw or were told").fill("Changed the lamp");
  await expect(form).toContainText("Confirm that you asked the member.");
  await form.getByLabel("I asked the member").check();
  // Another member was not asked yet.
  await member.selectOption("amir");
  await expect(credit).toBeDisabled();
  await member.selectOption("yael");
  await form.getByLabel("I asked the member").check();
  await credit.click();
  await expect(form.getByText("The credit is recorded")).toBeVisible();
  assert.match(dialogs.at(-1), /yael_demo/);
  assert.match(dialogs.at(-1), /72 /);
  assert.match(dialogs.at(-1), /No photo/);

  // The same action again is refused, and so is one above the daily limit.
  const again = async () => {
    await member.selectOption("yael");
    await form.getByLabel("What you saw or were told").fill("Once more");
    await form.getByLabel("I asked the member").check();
    await credit.click();
  };
  await form.getByRole("button", { name: "Credit another member" }).click();
  await again();
  await expect(form.getByRole("alert")).toContainText("identical report");
  await calculate(4);
  await again();
  await expect(form.getByRole("alert")).toContainText("daily limit");

  // With a photo, for another member.
  await member.selectOption("amir");
  await form.getByLabel("What you saw or were told").fill("Saw the lamp");
  await form
    .getByLabel("Photo, optional")
    .setInputFiles("demo/photos/workshop-led.jpg");
  await form.getByLabel("I asked the member").check();
  await credit.click();
  await expect(form.getByText("The credit is recorded")).toBeVisible();
  assert.match(dialogs.at(-1), /With a photo/);

  await as("yael");
  assert.equal(await balance(), before + 72);
  await page.locator("button[data-tab=account]").click();
  await expect(page.locator(".notices")).toContainText(
    "The Founder reported an action for you",
  );
  const history = page.locator(".personal-photos .my-reports article").first();
  // The notice opens the record.
  await page.locator(".notices > summary").click();
  await page
    .locator(".notices .notice")
    .filter({ hasText: "The Founder reported" })
    .locator(".notice-link")
    .click();
  await expect(history).toContainText(
    "The Founder reported for you · No photo",
  );
  await expect(history).toContainText("Changed the lamp");
  await expect(history.getByRole("button", { name: "View proof" })).toHaveCount(
    0,
  );
  await as("amir");
  await page.locator("button[data-tab=account]").click();
  await page.locator(".personal-photos .my-reports > summary").click();
  await page
    .locator(".personal-photos .my-reports article")
    .first()
    .getByRole("button", { name: "View proof" })
    .click();
  await expect(
    page.locator(".personal-photos .my-reports article img").first(),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  // Members see it without a name until the member agrees. Guests never do.
  const spiral = async () => {
    const body = await page.evaluate(async (token) => {
      const r = await fetch("/rest/v1/rpc/spiral", {
        method: "POST",
        headers: token ? { Authorization: "Bearer " + token } : {},
        body: JSON.stringify({ c: "00000000-0000-0000-0000-000000000001" }),
      });
      return r.json();
    }, spiral.token);
    return body.photos.find((x) => x.key === spiral.key);
  };
  const { reports } = JSON.parse(
    await readFile(resolve(directory, "state.json")),
  );
  spiral.key = reports.find((r) => r.recorded_by && r.proof).id;
  assert.equal(await spiral(), undefined);
  spiral.token = people.find((p) => p.id === "yael").token;
  const unnamed = await spiral();
  assert.ok(unnamed && !("name" in unnamed) && !("profile" in unnamed));
  const mine = page.locator(".personal-photos .my-reports article").first();
  await mine
    .getByRole("button", { name: "Link the photo to my account" })
    .click();
  await expect(
    mine.getByRole("button", { name: "Link the photo to my account" }),
  ).toHaveCount(0);
  assert.equal((await spiral()).name, "אמיר שקד");
});
