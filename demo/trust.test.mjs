import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { starterAction } from "./catalog.mjs";
import { initialState, people } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4213,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "trust-"));
  const state = initialState();
  const { definition } = starterAction;
  // Automatic decisions need a daily or a weekly limit.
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

test("the Founder gives and ends permissions, and only new reports change", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.locator(".locale").click();
  // Another person loads the page again, so what follows waits for the new page.
  const as = (id) =>
    Promise.all([
      page.waitForEvent("load"),
      page.locator("aside select").selectOption(id),
    ]);
  const balance = async () => {
    await page.locator("button[data-tab=wallet]").click();
    return parseFloat(
      await page.locator(".wallet .balance").first().innerText(),
    );
  };
  // The short form sends no quantity, so nothing is decided at once. A report with
  // a quantity goes to the same interface directly.
  async function send(hours) {
    const id = randomUUID();
    const c = "00000000-0000-0000-0000-000000000001";
    const headers = {
      Origin: origin,
      Authorization: "Bearer " + people.find((p) => p.id === "yael").token,
    };
    const post = async (path, options) => {
      const response = await page.request.post(origin + path, {
        headers,
        ...options,
      });
      assert.ok(response.ok(), path + " " + (await response.text()));
    };
    await post("/storage/v1/object/jawl-proof/" + c + "/" + id + ".jpg", {
      headers: { ...headers, "Content-Type": "image/jpeg" },
      data: await readFile("demo/photos/workshop-led.jpg"),
    });
    await post("/functions/v1/verify-proof", { data: { request_id: id } });
    const { action_id: a, version: v, definition } = starterAction;
    await post("/rest/v1/rpc/submit_report", {
      data: {
        c,
        a,
        v,
        inputs: { [definition.fields[0].key]: hours },
        description: "",
        request_id: id,
        share_members: true,
        share_guests: false,
      },
    });
    await page.evaluate(() =>
      window.dispatchEvent(new Event("reports-change")),
    );
    const { reports } = JSON.parse(
      await readFile(resolve(directory, "state.json")),
    );
    return reports.find((r) => r.id === id);
  }
  async function grant(...labels) {
    await as("noa");
    await page.locator('.founder-jump a[href="#founder-members"]').click();
    const card = page.locator("#member-yael .trust");
    await card.locator("summary").click();
    for (const label of labels) await card.getByLabel(label).click();
    await card.getByRole("button", { name: "Save permissions" }).click();
    await expect(card.getByRole("status")).toContainText("new reports only");
    return card;
  }
  await as("noa");
  await page.locator('.founder-jump a[href="#founder-members"]').click();
  await expect(page.locator("#member-noa .trust")).toHaveCount(0);
  await expect(page.locator("#member-yael .trust summary")).toHaveText(
    "Trust permissions · None",
  );

  await grant("Approve catalog reports automatically");
  await as("yael");
  const before = await balance();
  let sent = await send(1.25);
  assert.deepEqual([sent.status, sent.points], ["approved", null]);
  assert.equal(await balance(), before);

  // The remaining decisions are in the usual queue. Refusing needs a note.
  await as("noa");
  await page.locator('.founder-jump a[href="#founder-overview"]').click();
  await page.locator('[data-queue="pendingReports"] a').first().click();
  const row = page.locator(".report-queue article").first();
  await expect(row).toContainText("Approved automatically");
  await expect(row.getByRole("button", { name: "No points" })).toBeDisabled();
  await row.getByRole("button", { name: "Add the points" }).click();
  await expect(row.getByRole("button", { name: "Add the points" })).toHaveCount(
    0,
  );
  await row.getByLabel("Note (required to decline)").fill("Shows a face");
  await row.getByRole("button", { name: "Do not publish the photo" }).click();
  await expect(page.locator(".report-queue article")).toHaveCount(0);
  assert.ok(dialogs.some((x) => x.includes("Add the points")));

  await grant("Add points automatically", "Publish photos automatically");
  await as("yael");
  const paid = await balance();
  assert.ok(paid > before, "issued by the Founder");
  sent = await send(2);
  assert.ok(sent.photo_approved && sent.points > 0);
  const later = await balance();
  assert.ok(later > paid, "issued with the report");

  // The form counts one, and the member sees the credit at once.
  await page.locator("[data-tab=report]").click();
  const form = page.locator(".quick-report");
  const sendForm = async (result) => {
    await form
      .getByLabel("Action", { exact: true })
      .selectOption(starterAction.action_id);
    await form
      .locator("input[type=file]")
      .setInputFiles("demo/photos/seedling-water.jpg");
    await form.getByRole("button", { name: "Submit for review" }).click();
    await expect(form.getByRole("status")).toHaveText(result);
  };
  await sendForm("The report is approved and the points were added");
  const once = await balance();
  assert.equal(once, later + 36);

  // The same amounts again come to the Founder.
  sent = await send(2);
  assert.equal(sent.status, "pending");
  assert.equal(await balance(), once);

  const card = await grant(
    "Approve catalog reports automatically",
    "Add points automatically",
    "Publish photos automatically",
  );
  await expect(card.locator("summary")).toHaveText("Trust permissions · None");
  await as("yael");
  sent = await send(1.5);
  assert.equal(sent.status, "pending");
  assert.equal(await balance(), once);
});

test("the Founder sees what an action's limits allow before publishing", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.locator(".locale").click();
  await page.locator("aside select").selectOption("noa");
  await page.locator('.founder-jump a[href="#founder-energy"]').click();
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "Action", exact: true })
    .selectOption(starterAction.action_id);
  const terms = editor.getByRole("group", { name: "Action reward terms" });
  const missing = "There is no daily or weekly limit.";
  const check = async (daily, weekly) => {
    await terms.getByLabel("Daily jAwL limit").fill(daily);
    await terms.getByLabel("Weekly jAwL limit").fill(weekly);
    await editor.getByRole("button", { name: "Calculate estimate" }).click();
    await expect(editor.locator(".quote")).toBeVisible();
  };
  // The example is worth 36.
  await check("72", "35");
  await expect(editor).toContainText("can be approved in a day: 2");
  await expect(editor.getByRole("alert")).toHaveText(
    "The weekly jAwL limit is lower than one report like the example. It cannot be approved.",
  );
  await expect(terms).not.toContainText(missing);
  await check("", "");
  await expect(terms).toContainText(missing);
  await expect(editor.getByRole("alert")).toContainText(missing);
  if (process.env.SHOTS)
    await editor
      .getByRole("alert")
      .screenshot({ path: process.env.SHOTS + "/en.png" });
  await editor.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(editor).toContainText("published · v2", { ignoreCase: true });
  assert.ok(dialogs.at(-1).includes(missing));

  // The member's card names the actions that automatic approval cannot cover.
  await page.locator('.founder-jump a[href="#founder-members"]').click();
  const card = page.locator("#member-yael .trust");
  await card.locator("summary").click();
  const names = "so they always come to you: Workshop LED";
  await expect(card.getByLabel("Approve catalog reports")).not.toBeChecked();
  await expect(card).not.toContainText(names);
  await card.getByLabel("Approve catalog reports").click();
  await expect(card).toContainText(names);
});
