import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4202,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "options-"));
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

const picture = resolve("public/jawl-512.png");

test("the Founder renames the points, moves the menu and uploads a logo without code", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  page.on("dialog", (d) => d.accept());
  await page.goto(origin);
  await page.locator(".locale").click();
  const as = (id) => page.locator("aside select").selectOption(id);
  // By default the menu is above for a member and at the side for the Founder.
  const above = async () => {
    const menu = await page.locator(".app-menu > .tabs").boundingBox();
    return menu.width > menu.height;
  };
  await as("maya");
  await expect(page.locator(".report-workspace")).toBeVisible();
  assert.equal(await above(), true);
  await as("noa");
  await expect(page.locator(".founder-workspace")).toBeVisible();
  assert.equal(await above(), false);
  const settings = page.locator('.founder-jump a[href="#founder-content"]');
  await settings.click();
  const studio = page.locator(".studio");
  await studio.getByLabel("Name of the points").fill("5 Leaves ");
  await studio.getByLabel("Main menu on a computer").selectOption("menuTop");
  const own = studio.locator("option", { hasText: "My own picture" });
  await expect(own).toBeDisabled();
  await studio.getByLabel("Choose a logo picture").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a picture"),
  });
  await expect(studio.getByText("The picture was not saved")).toBeVisible();
  await studio.getByLabel("Choose a logo picture").setInputFiles(picture);
  const preview = studio.locator(".preview .own-logo img");
  await expect(preview).toBeVisible();
  await expect(preview).toHaveJSProperty("naturalWidth", 256);
  await expect(own).toBeEnabled();
  // Nothing changes for others before publication.
  await expect(page.locator("main > .brand .coin")).toBeVisible();
  const changes = studio.locator(".changes");
  await expect(changes).toContainText("Leaves");
  await expect(changes).toContainText("At the top");
  await expect(changes).toContainText("My own picture");
  await studio.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator("main > .brand .own-logo img")).toBeVisible();

  await as("maya");
  await page.locator("button[data-tab=wallet]").click();
  const wallet = page.locator(".wallet");
  await expect(wallet.locator(".balance")).toHaveText(/^[\d.]+ Leaves$/);
  await expect(wallet.locator("legend")).toHaveText("Transfer Leaves");
  await expect(page.locator("main")).not.toContainText(/jawl/i);
  const menu = await page.locator(".app-menu > .tabs").boundingBox();
  const content = await wallet.boundingBox();
  assert.ok(menu.y + menu.height <= content.y, "menu above the page");

  await as("");
  const logo = page.locator("main > .brand .own-logo img");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("alt", "jAwL");

  // The default returns with one button.
  await as("noa");
  await settings.click();
  await studio.getByRole("button", { name: "Reset branding" }).click();
  await studio.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator("main > .brand .coin")).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("data-menu", "menuByRole");
});
