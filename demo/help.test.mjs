import test from "node:test";
import { mkdtemp } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { demoConfig } from "./vite.config.mjs";

test("the question mark opens a short explanation in both languages", async (context) => {
  const directory = await mkdtemp(
    new URL("../.jawl-demo/help-", import.meta.url).pathname,
  );
  const server = await createServer({
    ...demoConfig({ port: 0, directory }),
    configFile: false,
    logLevel: "silent",
  });
  await server.listen();
  context.after(() => server.close());
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  context.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
  await page.locator("aside select").selectOption("yael");
  const box = page.locator("dialog.help");
  const english = [/Report Saved energy/, /Wallet How much/];
  const hebrew = [/דיווח חסכתם אנרגיה/, /ארנק כמה/];
  for (const [name, close, lines, other] of [
    ["עזרה", "הבנתי, תודה", hebrew, "English"],
    ["Help", "Got it, thanks", english, "עברית"],
  ]) {
    const open = page.getByRole("button", { name, exact: true });
    await open.click();
    for (const line of lines) await expect(box).toContainText(line);
    // All of it fits the small phone without scrolling sideways.
    expect(await box.evaluate((x) => x.scrollWidth <= x.clientWidth)).toBe(
      true,
    );
    await box.getByRole("button", { name: close }).click();
    await expect(box).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
    await open.click();
    await page.mouse.click(5, 5);
    await expect(box).toBeHidden();
    await page.getByRole("button", { name: other, exact: true }).click();
  }
  // The header keeps within the phone, and a guest learns where to register.
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fits()).toBe(true);
  await page.locator("aside select").selectOption("");
  await page.getByRole("button", { name: "עזרה", exact: true }).click();
  await expect(box).toContainText("עוד אין לכם חשבון?");
  expect(await fits()).toBe(true);
});
