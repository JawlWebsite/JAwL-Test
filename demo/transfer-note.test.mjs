import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4231,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "transfer-note-"));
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

test("a transfer needs a reason or a photo, and both reach the recipient", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const shot = async (name) =>
    process.env.SHOTS &&
    (await page.screenshot({
      path: process.env.SHOTS + "/" + name + ".png",
      fullPage: true,
    }));
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.locator(".locale").click();
  const as = async (id) => {
    await page.locator("aside select").selectOption(id);
    await page.locator("button[data-tab=wallet]").click();
  };
  const start = async () => {
    await page.getByLabel("To", { exact: true }).fill("amir");
    await page
      .getByRole("group", { name: "Matching recipients" })
      .getByRole("button")
      .click();
    await page.getByLabel("Amount to transfer", { exact: true }).fill("2");
  };
  const send = page.getByRole("button", { name: "Transfer", exact: true });
  const latest = page.locator(".transaction").first();
  await as("yael");

  // Nothing leaves without one of the two.
  await start();
  await expect(send).toBeDisabled();
  await expect(
    page.getByText("Write a reason and/or add a photo."),
  ).toBeVisible();
  await shot("empty-en");
  const reason = page.getByLabel("Reason for the transfer");
  await reason.fill("   ");
  await expect(send).toBeDisabled();
  await reason.fill("Thanks for the ladder");
  await send.click();
  await expect(page.getByText(/Receipt #/)).toBeVisible();
  assert.match(dialogs.at(-1), /Thanks for the ladder/);
  await expect(latest).toContainText("Thanks for the ladder");
  await expect(latest.getByRole("button")).toHaveCount(0);

  // A photo alone is enough.
  await start();
  await expect(reason).toHaveValue("");
  await page
    .locator(".wallet input[type=file]")
    .setInputFiles("demo/photos/workshop-led.jpg");
  await page.getByLabel(/Show the photo and the reason/).uncheck();
  await shot("photo-en");
  await send.click();
  await expect(
    latest.getByRole("button", { name: "View proof" }),
  ).toBeVisible();
  await expect(page.locator(".chosen-photo")).toHaveCount(0);

  // The recipient sees both and cannot remove. Others see nothing.
  await as("amir");
  await expect(page.locator(".transaction").nth(1)).toContainText(
    "Thanks for the ladder",
  );
  await expect(
    latest.getByRole("button", { name: "Remove the photo" }),
  ).toHaveCount(0);
  await latest.getByRole("button", { name: "View proof" }).click();
  await expect(page.locator("dialog img")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".locale").click();
  await shot("history-he");
  await page.locator(".locale").click();
  await as("lior");
  await expect(page.locator(".wallet")).not.toContainText("ladder");

  // The sender removes the photo. The transfer stays.
  await as("yael");
  await latest.getByRole("button", { name: "Remove the photo" }).click();
  await expect(latest.getByRole("button")).toHaveCount(0);
  await expect(latest).toContainText("2");
  await as("amir");
  await expect(latest.getByRole("button")).toHaveCount(0);
});

test("a promise waits for a balance, shows in the Spiral and another member can pay it", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const shot = async (name) =>
    process.env.SHOTS &&
    (await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }));
  const dialogs = [];
  page.on("dialog", (d) => (dialogs.push(d.message()), d.accept()));
  await page.goto(origin);
  await page.request.post(origin + "/__demo/reset", {
    headers: { origin },
    data: {},
  });
  await page.reload();
  await page.locator(".locale").click();
  const as = async (id, tab) => {
    await page.locator("aside select").selectOption(id);
    if (tab) await page.locator(`button[data-tab=${tab}]`).click();
  };
  const balance = async (id) => {
    await as(id, "wallet");
    return parseFloat(
      await page.locator(".wallet .balance").first().innerText(),
    );
  };
  const start = async (to, amount) => {
    await page.getByLabel("To", { exact: true }).fill(to);
    await page
      .getByRole("group", { name: "Matching recipients" })
      .getByRole("button")
      .click();
    await page.getByLabel("Amount to transfer", { exact: true }).fill(amount);
  };
  const before = {
    maya: await balance("maya"),
    amir: await balance("amir"),
    yael: await balance("yael"),
  };

  // More than the balance becomes a promise. Nothing moves.
  const sum = before.maya + 5;
  await as("maya", "wallet");
  await start("yael", String(sum));
  await page.getByLabel("Reason for the transfer").fill("Dinner for everyone");
  await page
    .locator(".wallet input[type=file]")
    .setInputFiles("demo/photos/drying-rack.jpg");
  await expect(page.getByText(/The balance is too low/)).toBeVisible();
  await page.getByRole("button", { name: "Conditional transfer" }).click();
  await expect(
    page.getByText("The conditional transfer is recorded"),
  ).toBeVisible();
  const mine = page.locator(".transaction").first();
  await expect(mine).toContainText("Waits for the Founder");
  await shot("promise-wallet");
  assert.equal(await balance("maya"), before.maya);

  // The Founder looks before members do.
  const conditional = page.locator(".spiral button.conditional");
  await as("amir", "spiral");
  await expect(page.locator(".spiral .picture").first()).toBeVisible();
  await expect(conditional).toHaveCount(0);
  await as("noa");
  const card = page.locator('[data-queue="pendingPhotos"]');
  await card.getByRole("link", { name: "Dinner for everyone" }).click();
  await expect(page.locator(".transferPhotos article")).toContainText(
    "Dinner for everyone",
  );
  await page.locator(".transferPhotos article").scrollIntoViewIfNeeded();
  await shot("promise-founder");
  await page.getByRole("button", { name: "Show in the Spiral" }).click();
  await expect(page.locator(".transferPhotos article")).toHaveCount(0);

  // The recipient cannot pay. Another member can, and sees no names.
  const dialog = page.locator("dialog.photo-dialog");
  await as("yael", "spiral");
  await conditional.click();
  await expect(dialog).toContainText("Dinner for everyone");
  await expect(
    dialog.getByRole("button", { name: "Pay instead of the sender" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await as("amir", "spiral");
  await conditional.click();
  await expect(dialog).toContainText(sum + " jAwL");
  await expect(dialog.locator("img")).toBeVisible();
  assert.doesNotMatch(await dialog.innerText(), /Maya|Yael|מאיה|יעל/);
  await shot("promise-spiral");
  await dialog
    .getByRole("button", { name: "Pay instead of the sender" })
    .click();
  await expect(conditional).toHaveCount(0);
  assert.equal(await balance("amir"), before.amir - sum);
  await expect(page.locator(".transaction").first()).toContainText(
    "for another member",
  );
  // Both sides see which action the jAwLs were earned by.
  await expect(page.locator(".transaction").first()).toContainText(
    /Earned by: \S/,
  );
  assert.equal(await balance("yael"), before.yael + sum);
  assert.equal(await balance("maya"), before.maya);
  await expect(page.locator(".transaction").first()).toContainText(
    "Another member paid for you",
  );

  // A second promise is kept by itself once the balance allows it.
  await start("amir", String(before.maya + 1));
  await page.getByLabel("Reason for the transfer").fill("Later");
  await page.getByRole("button", { name: "Conditional transfer" }).click();
  await expect(page.locator(".transaction").first()).toContainText("Later");
  await as("yael", "wallet");
  await start("maya", "2");
  await page.getByLabel("Reason for the transfer").fill("Here");
  await page.getByRole("button", { name: "Transfer", exact: true }).click();
  await expect(page.getByText(/Receipt #/)).toBeVisible();
  assert.equal(await balance("maya"), 1);
  await expect(
    page.getByRole("button", { name: "Cancel the conditional transfer" }),
  ).toHaveCount(0);

  // And one that is no longer wanted is cancelled.
  await start("amir", "50");
  await page.getByLabel("Reason for the transfer").fill("Never mind");
  await page.getByRole("button", { name: "Conditional transfer" }).click();
  await page
    .getByRole("button", { name: "Cancel the conditional transfer" })
    .click();
  await expect(page.locator(".wallet")).not.toContainText("Never mind");
  assert.equal(await balance("maya"), 1);
});
