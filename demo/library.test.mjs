import { after, before, test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4197,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "library-"));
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
  const library = page.locator(".library");
  const as = async (id) => {
    await page.locator("aside select").selectOption(id);
    await page.locator("button[data-tab=community]").click();
    await page.locator("button[data-part=knowledge]").click();
    await expect(library.locator(".topics").first()).toBeVisible();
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
  return { page, as, library, notice };
}

test("a suggestion is approved, found by search and discussed in the forum", async (t) => {
  const { page, as, library, notice } = await visit(t);
  await as("amir");
  const form = library.locator(".compose > form");
  await form
    .getByLabel("What am I sharing?")
    .fill("Fixing a <b>zip</b>\nRub the teeth with a pencil");
  await form.getByText("More options").click();
  await form.getByLabel("Type").selectOption({ label: "Guide" });
  await form.getByLabel(/^Link/).fill("https://example.org/zip");
  await form.getByRole("button", { name: "Share", exact: true }).click();
  await expect(library.locator(".item")).toContainText("Waiting for approval");
  await expect(library.locator(".item h3")).toHaveText("Fixing a <b>zip</b>");
  await as("yael");
  await expect(library).not.toContainText("zip");

  await as("noa");
  await library
    .locator(".forumQueue")
    .getByRole("button", { name: /zip/ })
    .click();
  await library.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(library.locator(".item")).not.toContainText(
    "Waiting for approval",
  );

  await as("yael");
  await library.locator(".finder > summary").click();
  await library.getByLabel("Search").fill("PENCIL");
  await library.getByRole("button", { name: "Search" }).click();
  await expect(library.locator(".topics button")).toHaveCount(1);
  await library.getByRole("button", { name: /zip/ }).click();
  await expect(library.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.org/zip",
  );
  await library
    .getByRole("button", { name: "Start a forum discussion" })
    .click();
  const forum = page.locator(".forum");
  await expect(forum).toContainText("Discussion about the item:");
  await forum
    .getByLabel("What would you like to talk about?")
    .fill("Works on metal too?");
  await forum.getByRole("button", { name: "Publish", exact: true }).click();
  await forum.locator(".linked").getByRole("button", { name: /zip/ }).click();
  await expect(
    library.getByRole("button", { name: "Open the forum discussion" }),
  ).toBeVisible();

  await as("amir");
  await notice("Update on your knowledge library item", /zip/);
  await expect(library.locator(".item h3")).toHaveText("Fixing a <b>zip</b>");
  await expect(library.getByRole("button", { name: "Edit" })).toHaveCount(0);
});

test("a note with the approval reaches only the author", async (t) => {
  const { page, as, library, notice } = await visit(t);
  await as("amir");
  const form = library.locator(".compose > form");
  await form
    .getByLabel("What am I sharing?")
    .fill("Drying herbs\nHang them in the shade");
  await form.getByRole("button", { name: "Share", exact: true }).click();
  await expect(library.locator(".item h3")).toHaveText("Drying herbs");
  await expect(library.locator(".notes")).toHaveCount(0);

  await as("noa");
  await library
    .locator(".forumQueue")
    .getByRole("button", { name: /herbs/ })
    .click();
  const notes = library.locator(".notes");
  await expect(
    notes.getByRole("button", { name: "Send note", exact: true }),
  ).toBeDisabled();
  await notes.getByLabel("Note", { exact: true }).fill("Add a <b>picture</b>");
  await notes.getByRole("button", { name: "Approve and send note" }).click();
  await expect(notes.locator(".body")).toHaveText("Add a <b>picture</b>");
  await expect(library.locator(".item")).not.toContainText(
    "Waiting for approval",
  );
  await expect(notes.getByLabel("Note", { exact: true })).toHaveValue("");
  await expect(
    notes.getByRole("button", { name: "Approve and send note" }),
  ).toHaveCount(0);
  await notes.getByLabel("Note", { exact: true }).fill("And a source");
  await notes.getByRole("button", { name: "Send note", exact: true }).click();
  await expect(notes.locator(".body")).toHaveCount(2);

  await as("yael");
  await library.getByRole("button", { name: /herbs/ }).click();
  await expect(library.locator(".item h3")).toHaveText("Drying herbs");
  await expect(library).not.toContainText("picture");

  await as("amir");
  await page.locator("[data-tab=account]").click();
  await page.locator(".notices > summary").click();
  await page
    .locator(".notice", { hasText: "The Founder left a note on your content" })
    .getByRole("button", { name: /herbs/ })
    .first()
    .click();
  await expect(notes).toContainText(
    "Visible only to the author and the Founder",
  );
  await expect(notes.locator(".body")).toHaveCount(2);
  await expect(notes.locator("textarea")).toHaveCount(0);
});

test("the Founder leaves a note on a forum topic", async (t) => {
  const { page, as } = await visit(t);
  const forum = page.locator(".forum");
  const topic = async (id) => {
    await as(id);
    await page.locator("button[data-part=forum]").click();
    await forum.getByRole("button", { name: /Quiet hours/ }).click();
  };
  await as("yael");
  await page.locator("button[data-part=forum]").click();
  await forum
    .getByLabel("What would you like to talk about?")
    .fill("Quiet hours\nFrom ten?");
  await forum.getByRole("button", { name: "Publish", exact: true }).click();
  await topic("noa");
  await forum.getByLabel("Note", { exact: true }).fill("Try a proposal");
  await forum.getByRole("button", { name: "Send note", exact: true }).click();
  await expect(forum.locator(".notes .body")).toHaveText("Try a proposal");
  await topic("amir");
  await expect(forum.locator(".thread")).toContainText("From ten?");
  await expect(forum.locator(".notes")).toHaveCount(0);
  await topic("yael");
  await expect(forum.locator(".notes .body")).toHaveText("Try a proposal");
});

test("a full workshop has a waiting list and private meeting details", async (t) => {
  const { as, library, notice } = await visit(t);
  const item = library.locator(".item");
  const open = () =>
    library.getByRole("button", { name: /Lamp repair/ }).click();
  await as("maya");
  await open();
  await expect(item).toContainText("Registered 1/2");
  await expect(item).toContainText("details appear after you register");
  await expect(item).not.toContainText("side gate");
  await item.getByRole("button", { name: "Register" }).click();
  await expect(item).toContainText("side gate");

  await as("lior");
  await open();
  await item.getByRole("button", { name: "Join the waiting list" }).click();
  await expect(item).toContainText("Your place in line: 1");
  await expect(item).not.toContainText("side gate");

  await as("maya");
  await open();
  await item.getByRole("button", { name: "Cancel registration" }).click();
  await expect(item).not.toContainText("side gate");

  await as("lior");
  await notice("A seat opened and you are registered", /Lamp/);
  await expect(item).toContainText("side gate");

  await as("noa");
  await open();
  await item.getByText("Participants · 2").click();
  await expect(item.locator("li")).toHaveCount(2);
  await item.getByRole("button", { name: "Edit" }).click();
  await item.getByLabel("Place (optional)").fill("Library");
  await item.getByRole("button", { name: "Save" }).click();
  await expect(item).toContainText("Library");
  await item.getByRole("button", { name: "Cancel workshop" }).click();
  await expect(item).toContainText("Cancelled");

  await as("lior");
  await notice("A workshop was cancelled", /Lamp/);
  await expect(item).toContainText("Checked together");
  await expect(item).not.toContainText("side gate");
});

test("the Founder changes who suggests workshops without code", async (t) => {
  const { page, as, library } = await visit(t);
  await as("noa");
  const settings = library.locator(".forumSettings");
  await settings.locator(":scope > summary").click();
  await settings
    .getByLabel("Who can suggest a workshop")
    .selectOption("founder");
  await settings
    .getByLabel("The Founder approves before publication")
    .uncheck();
  await settings
    .getByRole("button", { name: "Add a line · Categories" })
    .click();
  await expect(settings.getByRole("alert")).toBeVisible();
  await settings.getByLabel("Categories 4 · עברית").fill("מים");
  await settings.getByLabel("Categories 4 · English").fill("Water");
  await settings.getByRole("button", { name: "Publish" }).click();
  await expect(settings.locator(":scope > summary")).toContainText("v1");
  // Each area keeps its own versions.
  await page.locator("button[data-part=forum]").click();
  await expect(page.locator(".forum .forumSettings > summary")).toContainText(
    "v0",
  );

  await as("yael");
  await expect(
    library.getByText("Suggest a workshop", { exact: true }),
  ).toHaveCount(0);
  const form = library.locator(".compose > form");
  await form
    .getByLabel("What am I sharing?")
    .fill("Rain barrel\nPlace it under the gutter");
  await form.getByText("More options").click();
  await form.getByLabel("Category").selectOption({ label: "Water" });
  await form.getByRole("button", { name: "Share", exact: true }).click();
  await expect(library.locator(".item")).not.toContainText(
    "Waiting for approval",
  );
  await library.getByRole("button", { name: "Edit" }).click();
  await library.locator(".item").getByLabel("Title").fill("Rain barrels");
  await library.locator(".item").getByRole("button", { name: "Save" }).click();
  await expect(library.locator(".item h3")).toHaveText("Rain barrels");
});
