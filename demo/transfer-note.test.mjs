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
  await expect(page.getByText("Write a reason or add a photo.")).toBeVisible();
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
