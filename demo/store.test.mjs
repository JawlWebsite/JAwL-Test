import { after, before, test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4199,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "store-"));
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

async function visit(t) {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 900 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  page.on("dialog", (d) =>
    d.type() === "prompt" ? d.accept("Checked together") : d.accept(),
  );
  await page.goto(origin);
  await page.locator(".locale").click();
  const store = page.locator(".store");
  const as = async (id) => {
    await page.locator("aside select").selectOption(id);
    await page.locator("button[data-tab=community]").click();
    await page.locator("button[data-part=reuse]").click();
    await expect(store.locator(".thumbs").first()).toBeVisible();
  };
  const notice = async (kind, title) => {
    await page.locator("[data-tab=account]").click();
    await page.locator(".notices > summary").click();
    await page
      .locator(".notice", { hasText: kind })
      // Named once the exact record is known.
      .getByRole("button", { name: title })
      .click();
  };
  return { page, as, store, notice };
}

const picture = resolve("demo/photos/seedling-water.jpg");

test("an offered object is received, borrowed, queued for and returned", async (t) => {
  const { page, as, store, notice } = await visit(t);
  const item = store.locator(".item");
  await as("yael");
  const form = store.locator(".compose form");
  await form.getByLabel("What am I giving?").fill("<i>Watering</i> can");
  await form.getByText("More options").click();
  await form.getByLabel("Category").selectOption({ label: "Home" });
  await form.locator("input[type=file]").setInputFiles(picture);
  await form.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(item).toContainText("Waiting for receipt");
  await expect(item.locator("img")).toBeVisible();
  await as("maya");
  await expect(store).not.toContainText("Watering");

  await as("noa");
  await store
    .locator(".forumQueue", { hasText: "Objects waiting for receipt" })
    .getByRole("button", { name: /Watering/ })
    .click();
  await item.getByRole("button", { name: "Confirm receipt" }).click();
  await expect(item).toContainText("Available");

  await as("maya");
  await store.getByRole("button", { name: /Watering/ }).click();
  await expect(item.locator("h3")).toHaveText("<i>Watering</i> can");
  await expect(item.locator("img")).toBeVisible();
  await item.getByLabel("For how many days").fill("3");
  await item.getByLabel(/^Note/).fill("For the balcony");
  await item.getByRole("button", { name: "Send request" }).click();
  await expect(item).toContainText("Place in line: 1");
  await as("lior");
  await store.getByRole("button", { name: /Watering/ }).click();
  await item.getByLabel("How to request").selectOption("keep");
  await item.getByRole("button", { name: "Send request" }).click();
  await expect(item).toContainText("Place in line: 2");
  await expect(item).not.toContainText("balcony");

  await as("noa");
  await store
    .locator(".forumQueue", { hasText: "Requests waiting" })
    .getByRole("button", { name: /Watering/ })
    .click();
  await expect(item).toContainText("For the balcony");
  await item
    .getByRole("button", { name: "Approve and hand over" })
    .first()
    .click();
  await expect(
    item.getByRole("button", { name: "Confirm return" }),
  ).toBeVisible();
  await expect(
    item.getByRole("button", { name: "Approve and hand over" }),
  ).toHaveCount(0);

  await as("maya");
  await notice("Your request for an object was approved", /Watering/);
  await expect(item).toContainText("You have this object until");
  await as("amir");
  await store.getByRole("button", { name: /Watering/ }).click();
  await expect(item).toContainText("Expected back");
  await expect(item).not.toContainText("Requests and history");
  await item.getByRole("button", { name: "Start a forum discussion" }).click();
  const forum = page.locator(".forum");
  await forum
    .getByLabel("What would you like to talk about?")
    .fill("Does it leak?");
  await forum.getByRole("button", { name: "Publish", exact: true }).click();
  await forum
    .locator(".linked")
    .getByRole("button", { name: /Watering/ })
    .click();
  await expect(item).toBeVisible();

  await as("noa");
  await store
    .getByRole("button", { name: /Watering/ })
    .first()
    .click();
  await item.getByRole("button", { name: "Confirm return" }).click();
  await item.getByRole("button", { name: "Approve and hand over" }).click();
  await expect(item).toContainText("Given to keep");
  await as("amir");
  await expect(store).not.toContainText("Watering");
  await as("lior");
  await notice("Your request for an object was approved", /Watering/);
  await expect(item).toContainText("yours to keep");
});

test("a late loan is marked only for its borrower and the Founder", async (t) => {
  const { as, store } = await visit(t);
  await as("amir");
  const lamp = store.getByRole("button", { name: /LED lamp/ }).first();
  await expect(lamp).toContainText("Late");
  await as("yael");
  await expect(lamp).toBeVisible();
  await expect(lamp).not.toContainText("Late");
  await as("noa");
  await expect(
    store.locator(".forumQueue", { hasText: "Objects on loan" }),
  ).toContainText("Late");
});

test("the Founder turns on automatic approval and loans without code", async (t) => {
  const { as, store } = await visit(t);
  await as("noa");
  const settings = store.locator(".forumSettings");
  await settings.locator(":scope > summary").click();
  await settings.getByLabel("The Founder approves each request").uncheck();
  await settings.getByLabel("What members can request").selectOption("borrow");
  await settings.getByLabel("Longest loan in days").fill("4");
  await settings.getByRole("button", { name: "Publish" }).click();
  await expect(settings.locator(":scope > summary")).toContainText("v1");
  await as("yael");
  await store.getByRole("button", { name: /Tool shelf/ }).click();
  const item = store.locator(".item");
  await expect(item.getByLabel("How to request")).toHaveCount(0);
  await expect(item.getByLabel("For how many days")).toHaveAttribute(
    "max",
    "4",
  );
  await item.getByRole("button", { name: "Send request" }).click();
  await expect(item).toContainText("You have this object until");
});
