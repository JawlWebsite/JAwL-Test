import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";
import { initialState, people } from "./seed.mjs";
import { starterAction } from "./catalog.mjs";
import { demoConfig } from "./vite.config.mjs";

// The member overview and notices in the real interface, over the demo's own workflow.
const port = 4188,
  origin = "http://127.0.0.1:" + port;
const [noa, yael, amir] = people;
const report = randomUUID(),
  waiting = randomUUID(),
  discovery = randomUUID(),
  proposal = randomUUID();
let directory, server, browser;
const post = async (path, person, body, headers = {}) => {
  const response = await fetch(origin + path, {
    method: "POST",
    headers: {
      Origin: origin,
      Authorization: "Bearer " + person.token,
      ...headers,
    },
    body,
  });
  assert.ok(response.ok, path + " " + response.status);
  return response.json();
};
const rpc = (name, person, body) =>
  post(
    "/rest/v1/rpc/" + name,
    person,
    JSON.stringify({ c: COMMUNITY, ...body }),
    { "Content-Type": "application/json" },
  );
async function upload(person, id, filename) {
  const form = new FormData();
  const bytes = await readFile(
    new URL("./photos/" + filename, import.meta.url),
  );
  form.append("", new Blob([bytes], { type: "image/jpeg" }), "proof.jpg");
  await post(
    "/storage/v1/object/jawl-proof/" + COMMUNITY + "/" + id + ".jpg",
    person,
    form,
  );
  await post(
    "/functions/v1/verify-proof",
    person,
    JSON.stringify({ request_id: id }),
    { "Content-Type": "application/json" },
  );
}
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "overview-"));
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
  const action = { a: starterAction.action_id, v: 1, inputs: { x1: 2 } };
  for (const [id, description] of [
    [report, "Two hours"],
    [waiting, "Not reviewed yet"],
  ]) {
    await upload(yael, id, "workshop-led.jpg");
    await rpc("submit_report", yael, {
      ...action,
      request_id: id,
      description,
      share_members: true,
      share_guests: false,
    });
  }
  await rpc("review_report", noa, {
    report_id: report,
    decision: "approved",
    allow_photo: true,
    expected_points: 72,
  });
  await upload(yael, discovery, "drying-rack.jpg");
  await rpc("submit_discovery", yael, {
    request_id: discovery,
    description: "Air-dried tools",
    share_members: true,
    share_guests: false,
  });
  await rpc("review_discovery_photo", noa, {
    event_id: discovery,
    approve: true,
    why: "Clear photo",
  });
  await rpc("propose", amir, {
    proposal_id: proposal,
    title: "Shade for the workshop",
    category: "Garden",
    description: "Install shade cloth",
    rationale: "Reduce fan use",
    submit: true,
  });
  await rpc("review_proposal", noa, { p: proposal, decision: "published" });
  await rpc("review_proposal", noa, { p: proposal, decision: "voting" });
  await rpc("transfer", amir, {
    a: "demo-energy",
    recipient: yael.id,
    amt: "2",
    request_id: randomUUID(),
    reason: "Thanks",
  });
});
after(async () => {
  await browser?.close();
  await server?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});
async function account(t, language) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  await page.goto(origin);
  if (language === "en") await page.locator(".locale").click();
  await page.locator("aside select").selectOption("yael");
  await page.locator("[data-tab=account]").click();
  return page;
}

test("the account opens on balance, waiting work and photos with their statuses", async (t) => {
  const page = await account(t, "en");
  const overview = page.getByRole("region", { name: "Overview" });
  await expect(overview.getByRole("button", { name: /Balance/ })).toHaveText(
    "119 jAwL Balance",
  );
  await expect(overview.getByRole("button", { name: /Waiting/ })).toHaveText(
    "2 Waiting",
  );
  await expect(overview.getByRole("button", { name: /Actions/ })).toHaveText(
    "1 Actions",
  );
  const photos = overview.locator(".thumbs button");
  await expect(photos).toHaveCount(3);
  await expect(photos.locator("img")).toHaveCount(3);
  // Publication and energy are separate decisions.
  await expect(photos.first()).toContainText("Energy assessment pending");
  await expect(photos.first()).toContainText("Photo publication approved");
  await photos.last().click();
  const record = overview.locator(`[data-record="${report}"]`);
  await expect(record).toBeInViewport();
  for (const step of [
    "Submitted",
    "Photo publication approved",
    "Energy savings approved",
  ])
    await expect(record.locator(".dates")).toContainText(step);
  const open = overview.locator(`[data-record="${waiting}"] .dates`);
  await expect(open.locator("dt")).toHaveText(["Submitted"]);
});

test("each notice names its event and opens the exact record", async (t) => {
  const page = await account(t, "en");
  const row = (kind) => page.locator(".notice").filter({ hasText: kind });
  const steps = [
    ["Photo publication approved", "Air-dried tools", discovery],
    ["Voting", "Shade for the workshop", "proposal-" + proposal],
    ["Transfer", "2 jAwL", "transaction-demo-transfer-"],
    ["Approved", starterAction.definition.name.en, report],
  ];
  for (const [kind, name, id] of steps) {
    await page.locator("[data-tab=account]").click();
    const list = page.locator(".notices");
    if (!(await list.evaluate((element) => element.open)))
      await list.locator(":scope > summary").click();
    const notice = row(new RegExp("^" + kind + " "));
    await expect(notice).toHaveAttribute("data-unread", "true");
    await notice.getByRole("button", { name }).click();
    const record = page
      .locator(`[data-record^="${id}"], [id="${id}"]`)
      .filter({ visible: true });
    await expect(record).toBeInViewport();
    await expect(notice).not.toHaveAttribute("data-unread", "true");
  }
});

test("Wallet and Votes open on their content in both directions", async (t) => {
  for (const language of ["he", "en"]) {
    const page = await account(t, language);
    await page.locator("[data-tab=wallet]").click();
    await expect(page.locator(".wallet .balance")).toBeVisible();
    await page.locator("[data-tab=governance]").click();
    const votes = page.locator(".governance");
    await expect(votes.locator("textarea").first()).toBeVisible();
    // One required field, and the open vote without a further click.
    await expect(votes.locator("textarea:visible")).toHaveCount(1);
    await votes
      .getByRole("button", {
        name: language === "he" ? "בעד" : "For",
        exact: true,
      })
      .first()
      .scrollIntoViewIfNeeded();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
});
