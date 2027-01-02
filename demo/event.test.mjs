import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState, people } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

// The journey in docs/EVENT_WALKTHROUGH_HE.md, in Hebrew and with its numbers.
const port = 4194,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "event-"));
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

test("the birthday walkthrough works from the Spiral to the vote", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(6000);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(origin);
  const as = (id) => page.locator("aside select").selectOption(id);
  const tab = (id) => page.locator(`[data-tab=${id}]`).click();

  // 1. The Spiral as a guest, and the registration form.
  const photo = page.locator(".spiral .gallery button, .spiral .orbit button");
  await photo.first().click();
  await expect(page.getByRole("dialog").locator("img")).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "הרשמה", exact: true })
    .first()
    .click();
  await expect(page.getByLabel("שם תצוגה")).toBeVisible();

  // 2. A report.
  await as("yael");
  await tab("wallet");
  const balance = page.locator(".wallet .balance");
  const before = parseFloat(await balance.innerText());
  await tab("report");
  const form = page.locator(".quick-report");
  await form
    .getByLabel("פעולה", { exact: true })
    .selectOption({ label: "מנורת לד בסדנה" });
  await form
    .locator("input[type=file]")
    .setInputFiles(resolve("demo/photos/seedling-water.jpg"));
  await form.getByRole("button", { name: "שליחה לבדיקה" }).click();
  await expect(form.getByText("נשלח לבדיקה", { exact: true })).toBeVisible();

  // 3. The Founder's decision.
  await as("noa");
  await page.locator('[data-queue="pendingReports"] a').first().click();
  const report = page.locator(".report-queue [data-record]").first();
  const approve = report.getByRole("button", { name: "אושר", exact: true });
  await expect(report.locator(".amounts dd")).toHaveText(["36 kJ · 0.01 קוט״ש", /^36 /]);
  // One action counts as one. The Founder can correct the quantity before deciding.
  await report.locator(".update-quantity > summary").click();
  const quantity = report.locator(".evaluate input[type=number]").first();
  await expect(quantity).toHaveValue("1");
  await quantity.fill("2");
  await report.locator(".evaluate").getByRole("button").click();
  await expect(report.locator(".amounts dd")).toHaveText(["72 kJ · 0.02 קוט״ש", /^72 /]);
  await report.getByLabel("אישור פרסום התמונה").check();
  await approve.click();
  await expect(page.locator('[data-queue="pendingReports"] h4 b')).toHaveText(
    "0",
  );

  // 4. The reward and the notice.
  await as("yael");
  await tab("wallet");
  await expect
    .poll(async () => parseFloat(await balance.innerText()))
    .toBe(before + 72);
  assert.ok(before > 0);
  await tab("governance");
  await expect(page.locator(".governance").first()).toBeVisible();
  await expect(page.locator(".governance").first()).toContainText(
    "בעד 45 · נגד 30",
  );

  // 5. A proposal sent meanwhile is there when the tab opens again, without a refresh.
  await tab("wallet");
  const sent = await page.request.post(origin + "/rest/v1/rpc/propose", {
    headers: {
      Origin: origin,
      Authorization: "Bearer " + people.find((p) => p.id === "yael").token,
    },
    data: {
      c: "00000000-0000-0000-0000-000000000001",
      proposal_id: randomUUID(),
      title: "ספסל בצל",
      category: "",
      description: "",
      rationale: "",
      submit: true,
    },
  });
  assert.ok(sent.ok(), await sent.text());
  await tab("governance");
  await expect(page.locator(".governance")).toContainText("ספסל בצל");
});
