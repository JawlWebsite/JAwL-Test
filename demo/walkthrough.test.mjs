import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { demoConfig } from "./vite.config.mjs";
import { discoveryState } from "./discovery.mjs";

// The additional action uses the SQL suite’s multivariable definition and known answer.
const laundry = {
  action_id: "a1000000-0000-4000-8000-000000000002",
  version: 2,
  published: true,
  sample: { cycles: 2, power: 1.4 },
  definition: {
    name: { en: "Laundry", he: "כביסה" },
    assumptions: "Synthetic",
    active: true,
    boundary: "electricity",
    rate: 1000,
    cap: 20000,
    fields: [
      {
        key: "cycles",
        label: { en: "Cycles", he: "מחזורים" },
        unit: "count",
        min: 1,
        max: 10,
        integer: true,
      },
      {
        key: "power",
        label: { en: "Power", he: "הספק" },
        unit: "kWh",
        min: 0,
        max: 5,
        integer: false,
      },
    ],
    formula: ["*", "cycles", ["*", "power", 3600000]],
  },
};
const port = 4187,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "walkthrough-"));
  // Actual saved output of the 34ec301 Studio: Noa published Workshop LED
  // v2 with a daily cap of 50. Preserve both original action versions.
  const state = JSON.parse(
    await readFile(
      new URL("./fixtures/studio-34ec301.json", import.meta.url),
      "utf8",
    ),
  );
  state.actions.push(laundry);
  // Timestamp-free, unmatched legacy upload receipts count conservatively
  // against this identity’s first UTC day after upgrade.
  const legacyProof = await readFile(
    new URL("./photos/workshop-led.jpg", import.meta.url),
    "base64",
  );
  state.uploads = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      "00000000-0000-0000-0000-000000000001/e1000000-0000-4000-8000-" +
        String(i + 1).padStart(12, "0") +
        ".jpg",
      { owner: "lior", verified: true, jpeg: legacyProof },
    ]),
  );
  const { assessments } = discoveryState(state);
  const sample = assessments.find((a) => a.kind === "estimate");
  assessments.push({
    ...sample,
    assessor: "maya",
    joules: "36000",
    id: "d2000000-0000-4000-8000-000000000003",
  });
  await writeFile(resolve(directory, "state.json"), JSON.stringify(state));
  const config = demoConfig({ port, directory });
  server = await createServer({
    ...config,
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
async function session(t, role) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(origin);
  await page.locator(".locale").click();
  await page.locator("aside select").selectOption(role);
  return page;
}
const sections = { ".designer": "energy", ".energyReview": "review" };
async function open(page, selector) {
  if (sections[selector])
    await page
      .locator(`.founder-jump a[href="#founder-${sections[selector]}"]`)
      .click();
  const pane = page.locator(selector);
  if (!(await pane.evaluate((element) => element.open)))
    await pane.locator(":scope > summary").click();
  return pane;
}
async function report(page) {
  await page
    .locator("main nav")
    .getByRole("button", { name: "Report", exact: true })
    .click();
}
for (const role of ["noa", "yael"]) {
  test(
    role + " can estimate the LED action published by the 34ec301 Studio",
    async (t) => {
      const page = await session(t, role);
      let pane;
      if (role === "noa") pane = await open(page, ".designer");
      else {
        await report(page);
        pane = page
          .locator("details")
          .filter({
            has: page.getByText("Energy savings estimate", { exact: true }),
          })
          .last();
        if (!(await pane.evaluate((element) => element.open)))
          await pane.locator(":scope > summary").click();
      }
      await pane
        .getByLabel("Action", { exact: true })
        .selectOption("a1000000-0000-4000-8000-000000000001");
      await pane.getByLabel("Hours of use · h", { exact: true }).fill("1");
      await pane.getByRole("button", { name: "Calculate estimate" }).click();
      await expect(pane.locator(".quote dd")).toHaveText([
        "36,000 J",
        "36 jAwL",
      ]);
      await page.locator(".locale").click();
      await expect(
        page.getByText("תוצאת האומדן", { exact: true }),
      ).toBeVisible();
    },
  );
}
test("Founder previews the saved multi-variable action in the actual editor", async (t) => {
  const page = await session(t, "noa");
  const editor = await open(page, ".designer");
  await editor
    .getByLabel("Action", { exact: true })
    .selectOption(laundry.action_id);
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "10,080,000 J",
    "10,080 jAwL",
  ]);
});
test("member enters valid quantities for the same saved action", async (t) => {
  const page = await session(t, "yael");
  await report(page);
  if (
    !(await page
      .locator(".catalog-estimate")
      .evaluate((element) => element.open))
  )
    await page.getByText("Energy savings estimate", { exact: true }).click();
  await page
    .getByLabel("Action", { exact: true })
    .selectOption(laundry.action_id);
  await page.getByLabel("Cycles").fill("2");
  await page.getByLabel("Power · kWh", { exact: true }).fill("1.4");
  await page.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(page.locator(".catalog-estimate .quote dd")).toHaveText([
    "10,080,000 J",
    "10,080 jAwL",
  ]);
});
test("selected guided step stays legible with keyboard focus in both themes", async (t) => {
  const page = await session(t, "noa");
  const editor = await open(page, ".designer");
  await editor.locator(".action-guide-toggle input").check();
  const current = editor.locator('[aria-current="step"]');
  for (const scheme of ["dark", "light"]) {
    await page.locator(".preferences select").selectOption(scheme);
    await current.focus();
    const ratio = await current.evaluate((el) => {
      const style = getComputedStyle(el);
      const luminance = (color) =>
        color
          .match(/\d+/g)
          .slice(0, 3)
          .map(Number)
          .reduce((sum, n, i) => {
            const c = n / 255;
            return (
              sum +
              [0.2126, 0.7152, 0.0722][i] *
                (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
            );
          }, 0);
      const l = [style.color, style.backgroundColor]
        .map(luminance)
        .sort((a, b) => b - a);
      return (l[0] + 0.05) / (l[1] + 0.05);
    });
    assert.ok(ratio >= 4.5, scheme + " contrast " + ratio);
  }
});
test("Discovery accepts a detailed synthetic photograph from the browser file picker", async (t) => {
  const page = await session(t, "amir");
  await report(page);
  const form = await open(page, ".discoveries");
  const jpeg = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 1800;
    const ctx = c.getContext("2d"),
      bitmap = ctx.createImageData(1800, 1800);
    let n = 839;
    for (let i = 0; i < bitmap.data.length; i++) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      bitmap.data[i] = i % 4 === 3 ? 255 : n >>> 24;
    }
    ctx.putImageData(bitmap, 0, 0);
    return c.toDataURL("image/jpeg", 0.99).split(",")[1];
  });
  await form
    .locator("textarea")
    .first()
    .fill("Synthetic detailed environmental evidence");
  await form.locator("input[type=file]").setInputFiles({
    name: "synthetic.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpeg, "base64"),
  });
  const request = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().includes("/storage/v1/object/"),
  );
  await form.getByRole("button", { name: "Submit for review" }).click();
  assert.ok(
    Number((await (await request).allHeaders())["content-length"]) > 2200000,
  );
  await expect(
    form.getByText("Submitted for review", { exact: true }),
  ).toBeVisible({ timeout: 10000 });
});
test("Discovery distinguishes unreadable photos and an exhausted quota on repeat attempts", async (t) => {
  const page = await session(t, "lior");
  await report(page);
  const form = await open(page, ".discoveries");
  await form.locator("textarea").first().fill("Synthetic quota check");
  const file = form.locator("input[type=file]");
  const submit = form.getByRole("button", { name: "Submit for review" });
  await file.setInputFiles({
    name: "damaged.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("Unreadable synthetic image"),
  });
  await submit.click();
  await expect(form.getByRole("alert")).toContainText("could not be decoded");
  for (const name of ["drying-rack.jpg", "workshop-led.jpg"]) {
    await file.setInputFiles(resolve("demo/photos", name));
    await submit.click();
    await expect(form.getByRole("alert")).toContainText(
      "12 uploads per member per UTC day",
    );
  }
});
test("a member can submit a second independent assessment from the same photo", async (t) => {
  const page = await session(t, "yael");
  // Members start from the report screen.
  await expect(page.locator(".report-workspace")).toBeVisible();
  await page.locator("[data-tab=spiral]").click();
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  const photos = page.locator(".gallery button");
  await photos.first().waitFor();
  let found = false;
  for (let index = 0; index < (await photos.count()); index++) {
    await photos.nth(index).click();
    const dialog = page.getByRole("dialog");
    if ((await dialog.innerText()).includes("Energy assessment pending")) {
      found = true;
      break;
    }
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
  }
  assert.ok(found, "pending discovery is visible to an active member");
  const dialog = page.getByRole("dialog");
  for (const joules of [27000, 30000]) {
    await dialog
      .getByRole("button", { name: "Propose energy savings" })
      .click();
    await dialog.getByLabel("Proposed joules saved").fill(String(joules));
    for (const [label, value] of Object.entries({
      "Calculation formula": "15 W × 1800 s",
      "Measurements and units": "1800 s",
      "Calculation assumptions": "Fan off throughout",
      "Scientific references": "Synthetic watt-meter reading",
    }))
      await dialog.getByLabel(label).fill(value);
    await dialog
      .getByRole("button", { name: "Send for Founder review" })
      .click();
    await expect(
      dialog.getByText("Submission recorded for review"),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Propose energy savings" }),
    ).toBeVisible();
  }
  const state = JSON.parse(
    await readFile(resolve(directory, "state.json"), "utf8"),
  );
  assert.equal(
    state.discovery.assessments.filter(
      (row) =>
        row.assessor === "yael" &&
        row.photo_key === "drying-rack" &&
        row.kind === "estimate",
    ).length,
    2,
  );
});
test("two sources and 30000 J require proof inspection and then allow one decision", async (t) => {
  const page = await session(t, "noa");
  const queue = await open(page, ".energyReview");
  const item = queue
    .locator("article")
    .filter({ hasText: "Air-dried garden tools" });
  const estimates = item
    .locator(".assessmentRecord")
    .filter({ hasText: "Use estimate as a source" });
  await expect(estimates).toHaveCount(4);
  for (const record of (await estimates.all()).slice(0, 2)) {
    await record.locator("summary").click();
    await record.getByLabel("Use estimate as a source").check();
  }
  await expect(item.getByText(/Selected estimates · 2/)).toBeVisible();
  await item.getByLabel("Final joules saved").fill("30000");
  for (const label of [
    "Calculation formula",
    "Measurements and units",
    "Calculation assumptions",
    "Scientific references",
    "Decision reason",
  ])
    await item
      .getByLabel(label, { exact: false })
      .last()
      .fill("Synthetic evidence");
  const confirm = item.getByRole("button", {
    name: "Review and confirm decision",
  });
  await expect(confirm).toBeDisabled();
  await expect(
    item.getByText(
      "Open the proof photo before confirming the energy decision.",
      { exact: true },
    ),
  ).toBeVisible();
  await item
    .getByRole("button", { name: "View proof", exact: true })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("img")
    .evaluate((img) => img.decode());
  await page.keyboard.press("Escape");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(item).toHaveCount(0);
  const state = JSON.parse(
    await readFile(resolve(directory, "state.json"), "utf8"),
  );
  const decision = state.discovery.rows.find(
    (row) => row.photo_key === "drying-rack",
  );
  assert.equal(decision.decision.sources.length, 2);
  assert.equal(decision.discovery_energy.points, "30");
});
