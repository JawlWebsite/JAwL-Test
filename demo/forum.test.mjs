import { after, before, test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { initialState } from "./seed.mjs";
import { demoConfig } from "./vite.config.mjs";

const port = 4195,
  origin = "http://127.0.0.1:" + port;
let directory, server, browser;
before(async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(resolve(root, "forum-"));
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

async function visit(t, answer = "Checked together") {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 900 },
  });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  page.on("dialog", (d) =>
    d.type() === "prompt" ? d.accept(answer) : d.accept(),
  );
  await page.goto(origin);
  await page.locator(".locale").click();
  const as = async (id) => {
    await page.locator("aside select").selectOption(id);
    await page.locator("button[data-tab=community]").click();
    await expect(page.locator(".forum .topics")).toBeVisible();
  };
  return { page, as, forum: page.locator(".forum") };
}

test("a discussion becomes a linked proposal and its author hears of a reply", async (t) => {
  const { page, as, forum } = await visit(t);
  await as("maya");
  await forum
    .getByLabel("What would you like to talk about?")
    .fill("Shared bicycle pump\n<b>One pump</b> by the gate");
  await forum.locator(".compose").getByText("More options").click();
  await forum
    .locator("form")
    .getByLabel("Category")
    .selectOption({ label: "Energy" });
  await forum.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(forum.locator(".thread h3")).toHaveText("Shared bicycle pump");
  await expect(forum.locator(".post .body")).toHaveText(
    "<b>One pump</b> by the gate",
  );

  await as("amir");
  await forum.getByRole("button", { name: /Shared bicycle pump/ }).click();
  await forum.getByLabel("Reply", { exact: true }).fill("I have a spare one");
  await forum.getByRole("button", { name: "Send reply" }).click();
  await expect(forum.locator(".post .body").last()).toHaveText(
    "I have a spare one",
  );
  await expect(forum.getByLabel("Reply", { exact: true })).toHaveValue("");

  await as("maya");
  await page.locator("[data-tab=account]").click();
  await page.locator(".notices > summary").click();
  await page
    .locator(".notice", { hasText: "New reply in your discussion" })
    .getByRole("button", { name: "Shared bicycle pump" })
    .click();
  await expect(forum.locator(".thread h3")).toHaveText("Shared bicycle pump");
  await forum.getByRole("button", { name: "Turn into a proposal" }).click();
  const editor = page.locator("#new-proposal");
  await expect(editor.getByLabel("What do I propose?")).toHaveValue(
    "Shared bicycle pump",
  );
  await expect(editor).toContainText("will link to the forum discussion");
  await editor.getByRole("button", { name: "Send proposal" }).click();
  const proposal = page.locator(".governance article", {
    hasText: "Shared bicycle pump",
  });
  await proposal.getByText("Proposal details", { exact: true }).click();
  await proposal
    .getByRole("button", { name: "Open the forum discussion" })
    .click();
  await expect(forum.locator(".linked")).toContainText("Shared bicycle pump");
  await as("amir");
  await forum.getByRole("button", { name: /Shared bicycle pump/ }).click();
  await expect(forum.locator(".thread h3")).toBeVisible();
  await expect(forum.locator(".linked")).toHaveCount(0);
});

test("a proposal without a discussion can start one", async (t) => {
  const { page, as, forum } = await visit(t);
  await as("yael");
  await page.locator("button[data-tab=governance]").click();
  await page.getByText(/^Past votes/).click();
  const past = page.locator(".governance article", {
    hasText: "Audit storeroom lighting",
  });
  await past.getByText("Discussion and voting details").click();
  await past.getByRole("button", { name: "Start a forum discussion" }).click();
  await expect(forum).toContainText("Discussion about the proposal:");
  await forum
    .getByLabel("What would you like to talk about?")
    .fill("Which lamps first?");
  await forum.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(forum.locator(".linked")).toContainText(
    "Audit storeroom lighting",
  );
});

test("the Founder changes the rules without code, cites a decision and moderates", async (t) => {
  const { page, as, forum } = await visit(t);
  await as("noa");
  const settings = forum.locator(".forumSettings");
  await settings.locator(":scope > summary").click();
  const publish = settings.getByRole("button", { name: "Publish" });
  await expect(publish).toBeDisabled();
  await settings.getByLabel("Who can start a topic").selectOption("threshold");
  await settings.getByLabel(/Required jAwL balance/).fill("20");
  await settings.getByLabel("Approval before posting").selectOption("all");
  await settings
    .getByLabel(/Carries out a community decision/)
    .selectOption({ label: "בדיקת נורות במחסן / Audit storeroom lighting" });
  await publish.click();
  await expect(settings.locator(":scope > summary")).toContainText("v1");
  await page.locator("button[data-tab=governance]").click();
  await expect(
    page.locator(".governance article", {
      hasText: "Audit storeroom lighting",
    }),
  ).toContainText("Rules updated by this decision · Forum · v1");

  await as("maya");
  await expect(forum).toContainText("You cannot start a topic now");
  await forum.getByRole("button", { name: /electricity meter/ }).click();
  await forum.getByLabel("Reply", { exact: true }).fill("Morning works best");
  await forum.getByRole("button", { name: "Send reply" }).click();
  await expect(forum).toContainText("Waiting for approval");
  await as("yael");
  await expect(
    forum.getByLabel("What would you like to talk about?"),
  ).toBeVisible();
  await forum.getByRole("button", { name: /electricity meter/ }).click();
  await expect(forum.locator(".post")).toHaveCount(1);
  await forum.getByText("Report content", { exact: true }).click();
  await forum.getByLabel("What is the problem?").fill("Wrong category");
  await forum.locator(".post").getByRole("button", { name: "Submit" }).click();
  await expect(forum.getByRole("status")).toHaveText("Saved");

  await as("noa");
  const queue = forum.locator(".forumQueue");
  await expect(queue.locator("article")).toHaveCount(2);
  await queue.getByRole("button", { name: "Approve" }).click();
  await expect(queue.locator("article")).toHaveCount(1);
  await queue.getByRole("button", { name: "Hide" }).click();
  await expect(queue).toHaveCount(0);
  await as("yael");
  await expect(forum.locator(".topics")).not.toContainText("electricity meter");
  await as("maya");
  await forum.getByRole("button", { name: /electricity meter/ }).click();
  await expect(forum.locator(".post").first()).toContainText(
    "Hidden by the Founder",
  );
  await expect(forum.locator(".post").first()).toContainText(
    "Checked together",
  );

  await as("noa");
  await settings.locator(":scope > summary").click();
  await settings.getByLabel("The forum is open").uncheck();
  await publish.click();
  await expect(settings.locator(":scope > summary")).toContainText("v2");
  await settings.locator(":scope > summary").click();
  await settings.getByText("Restore version", { exact: true }).click();
  await settings.getByRole("button", { name: "Load for editing" }).click();
  await expect(settings.getByLabel("The forum is open")).toBeChecked();
});
