import { test, expect, type Locator, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "challenges.cloudflare.com")
      return route.fulfill({
        contentType: "application/javascript",
        body: 'window.turnstile={render:(_,opts)=>opts.callback("fixture"), remove:()=>{}}',
      });
    if (url.origin !== "http://127.0.0.1:4185") return route.abort();
    if (url.pathname.endsWith("/read_config"))
      return route.fulfill({ json: { version: 3 } });
    return route.continue();
  });
});

test("expired link is removed and explained in both directions", async ({
  page,
}) => {
  await page.goto("/?keep=1#error=access_denied&error_description=test");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\?keep=1$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByText("English").click();
  await expect(page.getByRole("alert")).toContainText("expired");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("one switch shows every typed password and resets between forms", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("English").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    "jAwL",
  );
  // On a phone the Spiral is seen first and the form opens on request.
  const login = page.getByRole("button", { name: "Log in" });
  const show = page.getByLabel("Show password");
  const password = page.getByPlaceholder("Password (");
  await expect(login).toBeInViewport({ ratio: 1 });
  await expect(password).toHaveCount(0);
  await login.click();
  await expect(login).toHaveAttribute("aria-expanded", "true");
  await expect(password).toBeInViewport({ ratio: 1 });
  await login.click();
  await expect(password).toHaveCount(0);
  await login.click();
  await password.fill("example-password");
  await expect(password).toHaveAttribute("type", "password");
  await show.check();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("example-password");
  await page.getByRole("button", { name: "Register" }).click();
  const confirm = page.getByPlaceholder("Confirm password");
  await expect(show).not.toBeChecked();
  await expect(password).toHaveAttribute("type", "password");
  await expect(confirm).toHaveAttribute("type", "password");
  await show.check();
  await expect(password).toHaveAttribute("type", "text");
  await expect(confirm).toHaveAttribute("type", "text");
  await show.uncheck();
  await expect(confirm).toHaveAttribute("type", "password");
});

test("application shows policy, checks passwords and sends accepted version", async ({
  page,
}) => {
  await page.route("**/functions/v1/register", (route) =>
    route.fulfill({ json: { result: "pending" } }),
  );
  let sent = 0;
  page.on("request", (r) => r.url().endsWith("/register") && sent++);
  await page.goto("/");
  await page.getByText("English").click();
  await page.getByRole("button", { name: "Register" }).click();
  const username = page.getByPlaceholder("Username");
  const problems = page.locator(".auth .problem");
  await expect(problems).toHaveCount(0);
  await username.fill("דנה לוי");
  await page.getByPlaceholder("Password (").fill("short");
  await page.getByRole("button", { name: "Submit" }).click();
  // Every wrong field says what it needs, and nothing is sent.
  await expect(problems).toHaveText([
    /English letters/,
    /At least 10/,
    /do not match/,
    /display name is needed/,
    /have to be accepted/,
  ]);
  await expect(username).toBeFocused();
  await expect(username).toHaveAccessibleDescription(/no spaces/);
  await expect(page.getByRole("status")).toContainText("Not sent yet");
  // A space that a phone keyboard adds does no harm.
  await username.fill("dana ");
  await page.getByPlaceholder("Password (").fill("example-password");
  await expect(problems).toHaveCount(3);
  expect(sent).toBe(0);
  await page.getByPlaceholder("Confirm password").fill("example-password");
  await page.getByPlaceholder("Display name").fill("Dana");
  await page.locator("summary").click();
  await expect(page.locator("details")).toContainText("v3");
  await page.getByRole("checkbox", { name: "I accept" }).check();
  const request = page.waitForRequest("**/functions/v1/register");
  await page.getByRole("button", { name: "Submit" }).click();
  expect((await request).postDataJSON()).toMatchObject({
    username: "dana",
    acceptedRules: true,
    acceptedVersion: 3,
  });
  await expect(page.getByRole("status")).toContainText("Pending approval");
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
});

test("active member sees welcome only until acknowledgement", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({
        access_token: "fixture",
        refresh_token: "fixture",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "fixture", email: "dana@users.jawl.invalid" },
      }),
    );
  });
  let welcomed = false;
  let name = "דנה כהן";
  await page.route("**/rpc/read_config", (r) =>
    r.fulfill({
      json: {
        public: {
          welcome: { he: "ברוכים הבאים לגינה", en: "Welcome to the garden" },
        },
      },
    }),
  );
  await page.route("**/rpc/me", (route) => route.fulfill({ json: "fixture" }));
  await page.route("**/rest/v1/memberships?*", (route) =>
    route.fulfill({
      json: {
        status: "active",
        role: "member",
        welcomed_at: welcomed ? "2026-01-01" : null,
        profiles: { username: "dana", display_name: name },
      },
    }),
  );
  await page.route("**/rpc/mark_welcomed", (route) => {
    welcomed = true;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await page.getByText("English").click();
  await expect(page.locator(".welcome h2")).toHaveText("Welcome to the garden");
  await page.getByRole("button", { name: "Let's do it", exact: true }).click();
  // A member starts on Report, the first tab, in both languages.
  const tabs = page.locator(".app-menu [data-tab]");
  for (const label of ["Report", "דיווח"]) {
    await expect(tabs.first()).toHaveText(label);
    await expect(tabs.first()).toHaveAttribute("aria-current", "page");
    await expect(tabs.nth(1)).toHaveAttribute("data-tab", "spiral");
    await expect(page.locator(".report-workspace")).toBeVisible();
    // On a computer the menu keeps to one line, and the status and the buttons
    // stand apart.
    await page.setViewportSize({ width: 1280, height: 800 });
    const top = (await tabs.first().boundingBox())!.y;
    expect((await tabs.last().boundingBox())!.y).toBe(top);
    const status = (await page.locator(".member-status").boundingBox())!;
    const language = (await page.locator(".locale").boundingBox())!;
    expect(
      label === "Report"
        ? language.x - status.x - status.width
        : status.x - language.x - language.width,
    ).toBeGreaterThan(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".locale").click();
    await page.reload();
  }
  await expect(
    page.getByRole("heading", { name: "Active member" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Active member" }),
  ).toBeVisible();
  await expect(page.locator(".welcome")).toHaveCount(0);
  await expect(page.locator(".member-status bdi")).toHaveText("דנה כהן");
  await page.getByRole("button", { name: "Account" }).click();
  const identity = page.locator(".identity bdi");
  await expect(identity).toHaveText(["דנה כהן", "@dana"]);
  // The longest allowed name must not widen a narrow phone.
  name = "שם".repeat(30);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.reload();
  await expect(page.locator(".member-status bdi")).toHaveText(name);
  await expect(page.locator(".member-status span")).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

test("Founder sees nothing but the code until it is accepted", async ({
  page,
}) => {
  const token = (aal: string) =>
    ["e30", Buffer.from(JSON.stringify({ aal })).toString("base64url"), "e30"].join(
      ".",
    );
  const user = {
    id: "owner",
    factors: [{ id: "totp", factor_type: "totp", status: "verified" }],
  };
  await page.addInitScript(
    ([access_token, user]) => {
      if (localStorage.getItem("sb-127-auth-token")) return;
      localStorage.setItem(
        "sb-127-auth-token",
        JSON.stringify({
          access_token,
          refresh_token: "fixture",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        }),
      );
    },
    [token("aal1"), user] as const,
  );
  const asked: string[] = [];
  await page.route("**/rest/v1/**", (route) => {
    const url = new URL(route.request().url());
    const resource = url.pathname.split("/").pop()!;
    asked.push(resource);
    if (resource === "read_config") return route.fulfill({ json: {} });
    if (resource === "me") return route.fulfill({ json: "owner" });
    if (resource === "memberships" && url.searchParams.has("profile_id"))
      return route.fulfill({
        json: {
          status: "active",
          role: "founder",
          welcomed_at: null,
          profiles: { username: "founder_test", display_name: "Noa" },
        },
      });
    return route.fulfill({ json: [] });
  });
  await page.route("**/auth/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/user")) return route.fulfill({ json: user });
    if (path.endsWith("/challenge"))
      return route.fulfill({ json: { id: "challenge", type: "totp" } });
    if (path.endsWith("/verify")) {
      if (route.request().postDataJSON().code !== "123456")
        return route.fulfill({ status: 422, json: { message: "invalid" } });
      return route.fulfill({
        json: {
          access_token: token("aal2"),
          refresh_token: "fixture",
          token_type: "bearer",
          expires_in: 3600,
          user,
        },
      });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("/");
  await page.getByText("English").click();
  const code = page.getByLabel("Authenticator app code");
  await expect(code).toBeFocused();
  await expect(page.locator(".welcome, .tabs, .member-status")).toHaveCount(0);
  await expect(page.getByText("Noa")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  // Only the sign-in state has been read; no content was requested.
  expect([...new Set(asked)].sort()).toEqual([
    "me",
    "memberships",
    "read_config",
  ]);
  await code.fill("000000");
  await code.press("Enter");
  await expect(page.getByRole("status").first()).not.toBeEmpty();
  await expect(page.locator(".welcome")).toHaveCount(0);
  await code.fill("123456");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.locator(".welcome")).toBeVisible();
  await expect(code).toHaveCount(0);
});

type Section = "overview" | "review" | "members" | "content" | "energy";
/** The Founder workspace shows one section at a time. */
async function section(page: Page, name: Section) {
  await page.locator(`.founder-jump a[href="#founder-${name}"]`).click();
}
async function founder(page: Page, first?: Section) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({
        access_token: "e30.eyJhYWwiOiJhYWwyIn0.e30",
        refresh_token: "fixture",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "owner", factors: [] },
      }),
    );
  });
  const versions: any[] = [];
  await page.route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const resource = url.pathname.split("/").pop();
    const published = versions.find((v) => v.state === "published");
    if (resource === "read_config")
      return route.fulfill({ json: published?.data ?? {} });
    if (resource === "me") return route.fulfill({ json: "owner" });
    if (resource === "founder_dashboard")
      return route.fulfill({
        json: { counts: { members: 1 }, monthly: [], branches: [] },
      });
    if (resource === "my_wallet")
      return route.fulfill({
        json: { assets: [], activity: [], pending: "0", savings: {} },
      });
    if (resource === "memberships" && url.searchParams.has("profile_id"))
      return route.fulfill({
        json: { status: "active", role: "founder", welcomed_at: "2026-01-01" },
      });
    if (resource === "config_versions")
      return route.fulfill({ json: versions });
    if (resource === "registration_backlog")
      return route.fulfill({ json: { overHour: 3, overMonth: 1 } });
    if (resource === "validate_config")
      return route.fulfill({ json: route.request().postDataJSON().candidate });
    if (
      ["save_config_draft", "publish_config", "rollback_config"].includes(
        resource ?? "",
      )
    ) {
      const body = route.request().postDataJSON();
      expect(body.expected_version).toEqual(versions.length);
      const draft = resource === "save_config_draft";
      const source = versions.find(
        (v) => v.version === body.to_version && v.state === "retired",
      );
      if (resource === "rollback_config") expect(source).toBeDefined();
      if (!draft && published) published.state = "retired";
      versions.unshift({
        version: versions.length + 1,
        state: draft ? "draft" : "published",
        created_at: new Date().toISOString(),
        data: resource === "rollback_config" ? source.data : body.new_data,
      });
      return route.fulfill({ json: versions.length });
    }
    return route.fulfill({ json: [] });
  });
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await page.locator(".locale").click();
  if (first) await section(page, first);
  return () => versions.find((v) => v.state === "published")?.data;
}
test("founder saves, resumes and publishes a branded draft", async ({
  page,
}) => {
  await founder(page, "members");
  await expect(
    page.getByText("Of these, older than 30 days", { exact: false }),
  ).toContainText("· 1");
  await section(page, "content");
  await page.getByText("What can I change without code?").click();
  await expect(page.getByText(/New calculation operators/)).toBeVisible();
  await page.getByLabel("Application name").fill("Garden");
  await page
    .getByRole("combobox", { name: "Palette", exact: true })
    .selectOption("earth");
  await expect(page.locator(".preview h1")).toContainText("Garden");
  await page.locator(".studio").getByText("Save draft").click();
  await expect(page.getByText("Draft · v1", { exact: true })).toBeVisible();
  await expect(page.locator("main > header h1")).toHaveAccessibleName("jAwL");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByLabel("Application name")).toHaveValue("Garden");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator("main > header h1")).toContainText("Garden");
  await expect(page.locator("main")).toHaveAttribute("data-palette", "earth");
});

test("founder compares settings and confirms an audited restore", async ({
  page,
}) => {
  await founder(page, "content");
  const studio = page.locator(".studio");
  const review = studio.locator(".changes");
  const name = studio.getByLabel("Application name");
  const publish = studio.getByRole("button", { name: "Publish", exact: true });
  const title = page.locator("main > header h1");
  await name.fill("Garden");
  await publish.click();
  await expect(title).toContainText("Garden");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await name.fill("Ocean");
  await studio
    .getByRole("combobox", { name: "Palette", exact: true })
    .selectOption("ocean");
  await expect(review.locator("dt")).toHaveText([
    "Application name",
    "Palette",
  ]);
  await expect(review.locator("dd")).toHaveText([
    "Published · Garden",
    "In editor · Ocean",
    "Published · Forest",
    "In editor · Ocean",
  ]);
  await publish.click();
  await expect(title).toContainText("Ocean");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await studio.getByText("History and import", { exact: true }).click();
  const load = studio.getByRole("button", { name: /Load version 1/ });
  const restore = studio.getByRole("button", { name: "Restore version 1" });
  await load.click();
  await expect(restore).toBeVisible();
  await expect(review).toContainText("In editor · Garden");
  await name.fill("Edited copy");
  await expect(restore).toHaveCount(0);
  await expect(publish).toBeEnabled();
  await load.click();
  await expect(title).toContainText("Ocean");
  const restored = page.waitForRequest("**/rpc/rollback_config");
  await restore.click();
  expect((await restored).postDataJSON()).toMatchObject({
    to_version: 1,
    expected_version: 2,
  });
  await expect(title).toContainText("Garden");
  await expect(page.locator("main")).toHaveAttribute("data-palette", "forest");
  await expect(studio).toContainText("v3");
});

test("concurrent version conflict keeps edits for export and stops stale publication", async ({
  page,
}) => {
  await founder(page, "content");
  const studio = page.locator(".studio");
  await page.route("**/rpc/publish_config", (r) =>
    r.fulfill({
      status: 400,
      json: { message: "configuration changed, reload" },
    }),
  );
  const publish = studio.getByRole("button", { name: "Publish", exact: true });
  await studio.getByLabel("Application name").fill("Pending");
  await publish.click();
  await expect(studio.getByRole("alert")).toContainText("Another session");
  await expect(publish).toBeDisabled();
  await expect(studio.getByLabel("Application name")).toHaveValue("Pending");
  await studio.getByText("History and import", { exact: true }).click();
  const file = page.waitForEvent("download");
  await studio.getByRole("button", { name: "Export settings" }).click();
  const stream = await (await file).createReadStream();
  let json = "";
  for await (const chunk of stream) json += chunk.toString();
  expect(JSON.parse(json)).toEqual({ public: { title: "Pending" } });
});

test("bilingual content reaches guests with working internal links and plain text FAQ", async ({
  page,
  browser,
}) => {
  const published = await founder(page, "content");
  const studio = page.locator(".studio");
  const preview = studio.locator(".preview");
  await studio.getByText("Bilingual content", { exact: true }).click();
  const pair = async (name: string, he: string, en: string) => {
    const field = studio.getByRole("group", { name, exact: true });
    await field.getByLabel("עברית").fill(he);
    await field.getByLabel("English").fill(en);
  };
  await pair("Introduction", "פעולה ירוקה", "Green action");
  await pair("Welcome heading", "ברוכים הבאים לגינה", "Welcome to the garden");
  await pair("Community rules", "כבדו את הגינה", "Respect the garden");
  const add = async (kind: string) => {
    await studio.getByRole("button", { name: "Add content block" }).click();
    await studio
      .getByRole("combobox", { name: "Block type" })
      .last()
      .selectOption(kind);
  };
  await add("faqEntry");
  await pair("Question", "איפה מתחילים?", "Where to start?");
  await pair("Answer", "כאן", "<strong>Here</strong>");
  await add("divider");
  await studio
    .getByRole("button", { name: "Move up", exact: true })
    .last()
    .click();
  await expect(preview.locator(".brand > hr + details")).toHaveCount(1);
  await add("pageButton");
  await pair("Page button", "מידע נוסף", "Learn more");
  await studio
    .getByRole("combobox", { name: "Destination" })
    .selectOption("how");
  const submit = studio.getByRole("button", { name: "Publish", exact: true });
  await expect(submit).toBeDisabled();
  await studio
    .getByText("Information and instructions", { exact: true })
    .click();
  await pair("How jAwL works", "תעדו פעולה", "Document an action");
  await pair("Login instructions", "היכנסו לחשבון", "Use your account");
  await pair("Registration instructions", "הצטרפו", "Join our garden");
  await pair("Footer", "הגינה שלנו", "Our community garden");
  await preview.getByRole("link", { name: "Learn more" }).click();
  await expect(
    preview.getByText("Document an action", { exact: true }),
  ).toBeVisible();
  await expect(preview.locator("hr")).toHaveCount(1);
  await expect(
    preview.getByText("Welcome to the garden", { exact: true }),
  ).toBeVisible();
  await submit.click();
  await expect(page.locator("main > footer")).toContainText(
    "Our community garden",
  );
  expect(published().public.welcome.en).toBe("Welcome to the garden");
  const guest = await browser.newPage({
    baseURL: "http://127.0.0.1:4185",
    viewport: { width: 390, height: 844 },
  });
  try {
    await guest.route("**/*", (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== "http://127.0.0.1:4185") return r.abort();
      if (url.pathname.endsWith("/read_config"))
        return r.fulfill({ json: { public: published().public } });
      if (url.pathname.endsWith("/spiral"))
        return r.fulfill({
          json: { photos: [], members: 0, actions: 0, issued: "0", energy: {} },
        });
      return r.continue();
    });
    await guest.goto("/");
    await expect(guest.locator(".brand")).toContainText("פעולה ירוקה");
    await guest.getByText("איפה מתחילים?", { exact: true }).click();
    await expect(guest.getByText("כאן", { exact: true })).toBeVisible();
    await guest.locator(".locale").click();
    await expect(guest.locator(".brand")).toContainText("Green action");
    await expect(
      guest.getByText("<strong>Here</strong>", { exact: true }),
    ).toBeVisible();
    await expect(guest.locator("details strong")).toHaveCount(0);
    await guest.getByRole("link", { name: "Learn more" }).click();
    await expect(
      guest.getByText("Document an action", { exact: true }),
    ).toBeVisible();
    await guest.getByRole("button", { name: "Log in" }).click();
    await expect(guest.locator(".instructions")).toHaveText("Use your account");
    await guest.getByRole("button", { name: "Register", exact: true }).click();
    await expect(guest.locator(".instructions")).toHaveText("Join our garden");
    await guest.getByText(/^Community rules and privacy policy/).click();
    await expect(
      guest.getByText("Respect the garden", { exact: true }),
    ).toBeVisible();
    await expect(guest.locator("footer")).toContainText("Our community garden");
  } finally {
    await guest.close();
  }
});

test("founder builds two input formula and publishes after preview", async ({
  page,
}) => {
  await founder(page, "energy");
  const rows: any[] = [];
  await page.route("**/rest/v1/action_versions?*", (r) =>
    r.fulfill({ json: rows }),
  );
  await page.route("**/rpc/preview_action", (r) =>
    r.fulfill({ json: { joules: "2000", points: "2" } }),
  );
  await page.route("**/rpc/save_action", (r) => {
    const body = r.request().postDataJSON();
    rows.push({
      action_id: body.a,
      version: 1,
      definition: body.d,
      published: true,
      sample: body.inputs,
    });
    return r.fulfill({ json: 1 });
  });
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor.getByLabel("Action · en").fill("Appliances");
  await editor.getByLabel("Action · he").fill("מכשירים");
  await editor.getByLabel("Assumptions").fill("Fixture");
  await editor.getByText("Add field").click();
  for (let i = 0; i < 2; i++) {
    await editor
      .getByLabel("Field label · en")
      .nth(i)
      .fill(["Quantity", "Joules"][i]);
    await editor
      .getByLabel("Field label · he")
      .nth(i)
      .fill(["כמות", "אנרגיה"][i]);
  }
  await editor.getByLabel("Maximum").nth(1).fill("1000");
  await editor.getByRole("combobox", { name: "Unit" }).nth(1).selectOption("J");
  await editor.getByLabel("Energy formula in joules").nth(2).selectOption("x2");
  await editor.getByLabel("Quantity", { exact: true }).fill("2");
  await editor.getByLabel("Joules · J").fill("1000");
  const publish = editor.getByText("Publish", { exact: true });
  await expect(publish).toBeDisabled();
  await editor.getByText("Calculate estimate").click();
  await expect(editor.getByRole("status")).toContainText("2 kJ");
  await publish.click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  expect(rows[0].definition.formula).toEqual(["*", "x1", "x2"]);
  expect(rows[0].sample).toEqual({ x1: 2, x2: 1000 });
});

test("wallet retains transfer key across a lost receipt", async ({ page }) => {
  await founder(page);
  const attempts: string[] = [];
  await page.route("**/rpc/my_wallet", (r) =>
    r.fulfill({
      json: {
        assets: [
          {
            id: "a",
            balance: "10",
            precision: 3,
            symbol: "JAwL",
            earned: "10",
            eligible: true,
            transferable: true,
          },
        ],
        activity: [],
        savings: {},
        pending: "0",
      },
    }),
  );
  const searches: string[] = [];
  await page.route("**/rpc/find_recipient", (r) => {
    searches.push(r.request().postDataJSON().username_query);
    return r.fulfill({
      json: [
        { username: "dana", display_name: "Dana", profile_id: "member" },
        { username: "maya", display_name: "Maya", profile_id: "other" },
      ],
    });
  });
  await page.route("**/rpc/transfer", (r) => {
    attempts.push(r.request().postDataJSON().request_id);
    expect(r.request().postDataJSON()).toMatchObject({ reason: "Thanks | again", with_photo: false, share: false });
    return attempts.length === 1
      ? r.fulfill({ status: 503, json: { message: "lost" } })
      : r.fulfill({ json: 21 });
  });
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  await page.getByText("Refresh balance").click();
  await page.getByLabel("To", { exact: true }).fill("da");
  await page.waitForTimeout(700);
  expect(searches).toEqual([]);
  await page.getByLabel("To", { exact: true }).pressSequentially("na");
  await expect(page.getByRole("group", { name: "Matching recipients" }).getByRole("button")).toHaveCount(2);
  // Typing on while a search waits asks the server once.
  expect(searches).toEqual(["dana"]);
  await expect(page.getByLabel("Amount to transfer", { exact: true })).toHaveCount(0);
  await page.getByRole("group", { name: "Matching recipients" }).getByRole("button", { name: /Dana/ }).click();
  await expect(page.getByText(/Selected recipient.*Dana/)).toBeVisible();
  await page.getByLabel("Amount to transfer", { exact: true }).fill("1.001");
  const send = page.getByRole("button", { name: "Transfer", exact: true });
  await expect(send).toBeDisabled();
  await page.getByLabel("Reason for the transfer").fill("Thanks | again");
  await send.click();
  await expect(page.getByText(/Outcome unknown/)).toBeVisible();
  await send.click();
  await expect(page.getByText("Receipt #21")).toBeVisible();
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toBe(attempts[1]);
});

async function gallery(page: Page) {
  await page.route("**/rpc/spiral", (r) =>
    r.fulfill({
      json: {
        photos: [{ key: "fixture" }],
        members: 3,
        actions: 1,
        issued: "2",
        energy: { electricity: "2000", fuel: "500" },
      },
    }),
  );
  await page.route("**/functions/v1/photo", (r) =>
    r.fulfill({
      contentType: "application/octet-stream",
      body: Buffer.from(
        "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
        "base64",
      ),
    }),
  );
}

test("founder previews and publishes bilingual tabs and gallery, then restores Wallet", async ({
  page,
}) => {
  await founder(page, "content");
  await gallery(page);
  const studio = page.locator(".studio");
  const nav = page.locator(".app-menu > nav.tabs");
  const edit = studio.getByText("Navigation and Spiral", { exact: true });
  await edit.click();
  const group = (name: string) =>
    studio.getByRole("group", { name, exact: true });
  const select = (name: string, value: string) =>
    studio.getByRole("combobox", { name, exact: true }).selectOption(value);
  const report = group("Report");
  await report.getByLabel("English").fill("Record action");
  await report.getByLabel("עברית").fill("הוספת פעולה");
  await report.getByRole("combobox").selectOption("★");
  // Report is the first tab, so it goes down one place and back up.
  const first = studio.locator(".preview .tabs > div").first();
  await expect(report.getByRole("button", { name: "Move up" })).toBeDisabled();
  await report.getByRole("button", { name: "Move down" }).click();
  await expect(first).toContainText("Spiral");
  await report.getByRole("button", { name: "Move up" }).click();
  await select("Default tab", "governance");
  await group("Wallet").getByRole("checkbox").uncheck();
  await expect(group("Account").getByRole("checkbox")).toBeDisabled();
  await expect(group("Votes").getByRole("checkbox")).toBeDisabled();
  await select("Photo layout", "grid");
  await select("Initial Spiral zoom", "2");
  await select("Thumbnail size", "70");
  await select("Photo spacing", "16");
  await select("Gallery background", "sky");
  await expect(first).toHaveText("★Record action");
  await expect(studio.locator(".preview .gallery .sample")).toHaveCount(16);
  await expect(nav.getByRole("button", { name: "Wallet" })).toBeVisible();
  const publish = studio.getByRole("button", { name: "Publish", exact: true });
  await publish.click();
  await expect(nav.locator("[aria-current]")).toHaveText("Votes");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(nav.locator("button").first()).toHaveText("★Record action");
  await expect(nav.getByRole("button", { name: "Wallet" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Spiral" }).click();
  await expect(page.locator(".spiral .viewport")).toHaveAttribute(
    "data-background",
    "sky",
  );
  await expect(page.locator(".spiral .gallery")).toHaveCSS("gap", "16px");
  await page.locator(".spiral-tools > summary").click();
  await page
    .locator(".spiral")
    .getByRole("button", { name: "Energy Spiral" })
    .click();
  await expect(page.locator(".spiral .orbit button")).toHaveCSS(
    "width",
    "140px",
  );
  await nav.getByRole("button", { name: "Account" }).click();
  await page.locator(".account-settings > summary").click();
  await expect(
    page.getByRole("button", { name: /Create recovery codes/ }),
  ).toBeVisible();
  await page.getByRole("button", {name:"Founder workspace"}).click();
  await section(page, "content");
  await edit.click();
  await group("Wallet").getByRole("checkbox").check();
  await publish.click();
  await expect(nav.locator("button")).toHaveCount(6);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(nav.getByRole("button", { name: "Wallet" })).toBeVisible();
});

test("the app menu stays beside the page and the Founder's sections stay above", async ({
  page,
}) => {
  await founder(page);
  const menu = page.locator(".app-menu > nav.tabs");
  const sections = page.locator(".founder-jump");
  for (const width of [1280, 1000]) {
    await page.setViewportSize({ width, height: 700 });
    await sections.getByRole("link").last().click();
    await expect(page.locator("#founder-energy")).toBeInViewport();
    await expect(menu).toBeInViewport({ ratio: 1 });
    await expect(sections).toBeInViewport({ ratio: 1 });
    const side = (await menu.boundingBox())!;
    const top = (await sections.boundingBox())!;
    const heading = (await page.locator("#founder-energy").boundingBox())!;
    // English reads from the left, so the menu is on that side.
    expect(side.x + side.width).toBeLessThan(top.x);
    expect(top.y + top.height).toBeLessThanOrEqual(heading.y);
  }
  // A screen opened from far down the page starts at its top.
  await menu.getByRole("button", { name: "Account" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("a guest sees the Spiral on the left and the form on the right", async ({
  page,
}) => {
  await gallery(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const form = page.locator(".auth");
  for (const dir of ["rtl", "ltr"]) {
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(form.locator("input").first()).toBeVisible();
    const spiral = (await page.locator(".spiral").boundingBox())!;
    const side = (await form.boundingBox())!;
    expect(spiral.x + spiral.width).toBeLessThan(side.x);
    expect(side.y).toBe(spiral.y);
    await page.locator(".locale").click();
  }
});

test("guest gallery supports grid and anonymous photo dialog", async ({
  page,
}) => {
  await gallery(page);
  await page.goto("/");
  await page.locator(".locale").click();
  await page.locator(".spiral-tools > summary").click();
  const energy = page.locator(".spiral-tools p").last();
  await expect(energy).toHaveText("2.5 kJ");
  await expect(page.locator(".metrics")).toContainText("< 0.01kWh saved");
  await page.locator(".locale").click();
  await expect(energy).toHaveText("2.5 kJ");
  await page.locator(".locale").click();
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await page.getByRole("button", { name: "Shared photo 1" }).click();
  await expect(page.getByRole("dialog").locator("img")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveText("Close");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("submit proposal and review frozen voting figures", async ({ page }) => {
  await founder(page);
  const rule = {
    version: 1,
    days: 7,
    model: "linear",
    quorum: 20,
    threshold: 50,
    changes: true,
  };
  const proposals: any[] = [];
  await page.route("**/rest/v1/voting_policies?*", (r) =>
    r.fulfill({ json: [rule] }),
  );
  await page.route("**/rest/v1/proposals?*", (r) =>
    r.fulfill({ json: proposals }),
  );
  await page.route("**/rpc/propose", (r) => {
    const body = r.request().postDataJSON();
    proposals.push({
      ...body,
      id: body.proposal_id,
      state: "submitted",
      author: "owner",
      voting_policies: rule,
    });
    return r.fulfill({ json: body.proposal_id });
  });
  await page.route("**/rpc/review_proposal", (r) => {
    const { decision } = r.request().postDataJSON();
    expect(decision).toBe(
      proposals[0].state === "submitted" ? "published" : "voting",
    );
    proposals[0].state = decision;
    if (decision === "published") return r.fulfill({ status: 204 });
    proposals[0].deadline = new Date(Date.now() + 600000).toISOString();
    return r.fulfill({ status: 204 });
  });
  await page.route("**/rpc/tally", (r) =>
    r.fulfill({
      json: {
        mine: 0,
        total: 12,
        yes: 3,
        no: 0,
        participants: 1,
        choice: null,
        support: 100,
        participation: 25,
      },
    }),
  );
  await page.getByRole("button", { name: "Votes", exact: true }).click();
  await page.getByLabel("What do I propose?").fill("Garden");
  await page.getByRole("button", { name: "Send proposal" }).click();
  // The server refuses these two without a note, so the form asks for it first.
  const answers = ["Ask the member to clarify", "Reject proposal"].map((name) =>
    page.getByRole("button", { name, exact: true }),
  );
  const note = page.getByLabel(/^Note \(required for a clarification/);
  for (const answer of answers) await expect(answer).toBeDisabled();
  await note.fill("  ");
  for (const answer of answers) await expect(answer).toBeDisabled();
  await note.fill("Which garden?");
  for (const answer of answers) await expect(answer).toBeEnabled();
  // Each button says what it does before it is sent. Declining sends nothing.
  const asked = async (button: Locator) => {
    const dialog = page.waitForEvent("dialog");
    const click = button.click();
    const box = await dialog;
    const text = box.message();
    await box.dismiss();
    await click;
    return text;
  };
  page.removeAllListeners("dialog");
  expect(await asked(answers[0])).toMatch(/^Return the proposal to the member/);
  expect(await asked(answers[1])).toMatch(/^Reject the proposal\?/);
  await note.fill("");
  const publish = page.getByRole("button", { name: "Publish proposal" });
  expect(await asked(publish)).toMatch(/cannot be returned for changes/);
  expect(proposals[0].state).toBe("submitted");
  page.on("dialog", (d) => d.accept());
  await publish.click();
  await expect(page.getByText(/Voting has not opened yet/)).toBeVisible();
  await expect(page.getByText(/Your weight/)).toHaveCount(0);
  await page.getByRole("button", { name: "Open voting" }).click();
  await expect(page.getByText(/Your weight/)).toContainText("0 / 12");
  await expect(
    page.getByRole("button", { name: "For", exact: true }),
  ).toHaveCount(0);
});

test("appearance presets maintain text contrast and publish on mobile", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await founder(page, "content");
  const studio = page.locator(".studio");
  const preview = studio.locator(".preview");
  const select = (name: string, value: string) =>
    studio.getByRole("combobox", { name, exact: true }).selectOption(value);
  await select("Text size", "extraLarge");
  await select("Typeface", "serif");
  await select("Logo", "leaf");
  for (const scheme of ["dark", "light"]) {
    await select("Color mode", scheme);
    for (const palette of ["forest", "earth", "ocean"]) {
      await select("Palette", palette);
      for (const accent of ["matchPalette", "ochre", "plum"]) {
        await select("Accent color", accent);
        const ratios = await preview.evaluate((el) => {
          const luminance = (rgb: string) => {
            const [r, g, b] = rgb.match(/[0-9.]+/g)!.map((n) => {
              const x = Number(n) / 255;
              return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const contrast = (fg: string, bg: string) => {
            const a = luminance(fg),
              b = luminance(bg);
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          };
          const base = getComputedStyle(el);
          const heading = getComputedStyle(el.querySelector("h1")!);
          const current = getComputedStyle(el.querySelector("[aria-current]")!);
          return [
            contrast(base.color, base.backgroundColor),
            contrast(heading.color, base.backgroundColor),
            contrast(current.color, current.backgroundColor),
          ];
        });
        expect(
          Math.min(...ratios),
          [scheme, palette, accent].join("/"),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
  await expect(preview).toHaveCSS("color-scheme", "light");
  await expect(page.locator("main")).toHaveAttribute("data-scheme", "dark");
  await studio.getByRole("button", { name: "Publish", exact: true }).click();
  const main = page.locator("main");
  await expect(main).toHaveCSS("color-scheme", "light");
  await expect(main).toHaveCSS("font-family", /Georgia/);
  await expect(main).toHaveCSS("font-size", "22.1px");
  await expect(main.locator("> header h1")).toContainText("🌿");
  await expect(main).toHaveAttribute("data-accent", "plum");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(studio).toBeVisible();
  const fits = () =>
    page.evaluate(() => document.body.scrollWidth <= innerWidth);
  await expect.poll(fits).toBeTruthy();
  await page.locator(".locale").click();
  await expect.poll(fits).toBeTruthy();
  await studio.getByRole("button", { name: "שחזור מיתוג בסיסי" }).click();
  await expect(preview).toHaveAttribute("data-scheme", "dark");
  await expect(preview).toHaveCSS("font-size", "17px");
  await expect(main).toHaveCSS("color-scheme", "light");
});

test("a template becomes a new action and coefficient edits require a fresh preview", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  const template = editor.getByRole("combobox", {
    name: "New action from template",
  });
  const versions: any[] = [];
  await page.route("**/rest/v1/action_versions?*", (r) =>
    r.fulfill({ json: versions }),
  );
  await page.route("**/rpc/save_action", (r) => {
    const { a, d, expected_version, publish, inputs } = r
      .request()
      .postDataJSON();
    const prior = versions.filter((v) => v.action_id === a);
    expect(publish).toBe(versions.length < 2);
    expect(expected_version).toBe(prior.length);
    versions.unshift({
      action_id: a,
      version: expected_version + 1,
      definition: d,
      sample: inputs,
      published: publish,
    });
    return r.fulfill({ json: expected_version + 1 });
  });
  await page.route("**/rpc/preview_action", (r) => {
    const { d, inputs } = r.request().postDataJSON();
    expect(d.formula).toEqual(["*", "x1", versions.length ? 4000000 : 5040000]);
    expect(inputs).toEqual({ x1: 1 });
    return r.fulfill({
      json: {
        joules: String(d.formula[2]),
        points: String(d.formula[2] / d.rate),
      },
    });
  });
  const formula = editor.locator(".formulaSummary");
  await template.selectOption("powerHours");
  await expect(formula).toContainText("Power avoided [W] × Duration [h]");
  await expect(formula).toContainText("3600");
  await template.selectOption("quantityCoeff");
  await expect(editor.getByLabel("Action · en")).toHaveValue(
    "Electric dryer cycles avoided",
  );
  await editor
    .getByLabel("Assumptions and sources")
    .fill("Synthetic local check");
  const calculate = editor.getByRole("button", { name: "Calculate estimate" });
  const publish = editor.getByRole("button", { name: "Publish", exact: true });
  await calculate.click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "5.04 MJ · 1.4 kWh",
    "5,040 jAwL",
  ]);
  await publish.click();
  await expect(
    editor.getByRole("combobox", { name: "Action", exact: true }),
  ).toHaveValue(/.+/);
  await editor
    .getByRole("spinbutton", { name: "Constant", exact: true })
    .fill("4000000");
  await expect(editor.getByLabel("Joules per jAwL")).toHaveCount(0);
  await editor.getByLabel("Reward rounding").selectOption("down");
  await expect(publish).toBeDisabled();
  await calculate.click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "4 MJ · 1.11 kWh",
    "4,000 jAwL",
  ]);
  await publish.click();
  await expect.poll(() => versions.length).toBe(2);
  expect(versions[0].action_id).toBe(versions[1].action_id);
  expect(versions[1].definition.formula).toEqual(["*", "x1", 5040000]);
  expect(versions[0].definition.rate).toBe(1000);
  expect(versions[0].definition.rounding).toBe("down");
  expect(versions[1].definition.rounding).toBeUndefined();
  await calculate.click();
  await editor.getByText("Use as a new action").click();
  await expect(publish).toBeDisabled();
  await expect(editor.getByLabel("Available to members")).not.toBeChecked();
  await expect(editor.getByLabel("Action · en")).toHaveValue("");
  await editor.getByLabel("Action · en").fill("Second dryer");
  await editor.getByLabel("Action · he").fill("מייבש שני");
  await editor.getByText("Save draft", { exact: true }).click();
  await expect.poll(() => versions.length).toBe(3);
  expect(versions[0].action_id).not.toBe(versions[1].action_id);
  expect(versions[0].definition).toEqual({
    ...versions[1].definition,
    name: { en: "Second dryer", he: "מייבש שני" },
    active: false,
  });
  expect(versions[1].definition.active).toBe(true);
  await template.selectOption("powerMinutes");
  await expect(formula).toContainText("Duration [min]");
  await expect(
    editor.getByRole("combobox", { name: "Action", exact: true }),
  ).toHaveValue("");
  await expect(publish).toBeDisabled();
});

test("founder publishes report questions and reviews private responses with a proof upload", async ({
  page,
}) => {
  await founder(page, "energy");
  const catalog: any[] = [];
  const reports: any[] = [];
  await page.route("**/rpc/report_matches", (r) =>
    r.fulfill({ json: { [r.request().postDataJSON().ids[0]]: 1 } }),
  );
  const quote = { joules: "5040000", points: "5040", boundary: "electricity" };
  await page.route("**/rest/v1/action_versions?*", (r) =>
    r.fulfill({ json: catalog }),
  );
  await page.route("**/rest/v1/reports?*", (r) => {
    const selection = new URL(r.request().url()).searchParams.get("select");
    if (selection?.includes("action_versions"))
      expect(selection).toContain("profiles!reports_contributor_fkey");
    return r.fulfill({ json: reports });
  });
  await page.route("**/rpc/preview_action", (r) => r.fulfill({ json: quote }));
  await page.route("**/rpc/save_action", (r) => {
    const { a, d, inputs } = r.request().postDataJSON();
    expect(d.guide.position).toBe(4);
    catalog.push({
      action_id: a,
      version: 1,
      published: true,
      definition: d,
      sample: inputs,
    });
    catalog.push({
      ...catalog[0],
      action_id: "other",
      definition: {
        ...d,
        name: { he: "הליכה", en: "Walking" },
        guide: { position: 1, category: { en: "Travel", he: "תחבורה" } },
      },
    });
    return r.fulfill({ json: 1 });
  });
  await page.route("**/rpc/estimate_action", (r) => r.fulfill({ json: quote }));
  let uploaded = false;
  await page.route("**/storage/v1/object/jawl-proof/**", (r) => {
    expect(
      r
        .request()
        .postDataBuffer()
        ?.includes(Buffer.from([255, 216, 255])),
    ).toBeTruthy();
    uploaded = true;
    return r.fulfill({ json: { Key: "fixture.jpg" } });
  });
  let verifiedId: string;
  await page.route("**/functions/v1/verify-proof", (r) => {
    expect(uploaded).toBeTruthy();
    verifiedId = r.request().postDataJSON().request_id;
    return r.fulfill({ json: { verified: true } });
  });
  await page.route("**/rpc/submit_report", (r) => {
    expect(r.request().postDataJSON().request_id).toBe(verifiedId);
    const { inputs, request_id, share_members, share_guests } = r
      .request()
      .postDataJSON();
    expect(uploaded).toBeTruthy();
    expect([share_members, share_guests]).toEqual([false, false]);
    expect(inputs).toBeNull();
    reports.push({
      id: request_id,
      proof: "fixture.jpg",
      share_members,
      share_guests,
      status: "pending",
      inputs: {},
      estimate: null,
      version: 1,
      profiles: { display_name: "Tester" },
      action_versions: catalog[0],
      submitted_at: new Date().toISOString(),
    });
    return r.fulfill({ json: request_id });
  });
  await page.route("**/rpc/evaluate_report", (r) => {
    const { inputs } = r.request().postDataJSON();
    expect(inputs).toEqual({
      x1: 1,
      q1: "Private answer",
      q2: true,
      q3: "1",
    });
    Object.assign(reports[0], {
      inputs: { ...inputs, _photoActivity: true },
      estimate: quote,
      evaluated_by: "owner",
    });
    return r.fulfill({ json: quote });
  });
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("quantityCoeff");
  await editor.getByLabel("Assumptions and sources").fill("Reviewed fixture");
  await editor.getByLabel("The action or result is visible").check();
  await editor.getByLabel("Add a custom entry unit").check();
  await editor.getByLabel("Entry unit name · en").fill("Pair");
  await editor.getByLabel("Entry unit name · he").fill("זוג");
  await editor.getByLabel("Formula units per entry unit").fill("2");
  await editor.getByLabel("Report default").fill("2");
  await editor.getByLabel("Daily jAwL limit").fill("6000");
  await editor.getByLabel("Weekly jAwL limit").fill("12000");
  await editor.getByLabel("Additional references").fill("Lab protocol 2025");
  await editor.getByRole("button", { name: "Add coefficient" }).click();
  await editor.getByLabel("Coefficient name · en").fill("Dryer saving");
  await editor.getByLabel("Coefficient name · he").fill("חיסכון במייבש");
  await editor.getByLabel("Coefficient value").fill("5040000");
  await editor.getByLabel("Coefficient unit").fill("J/cycle");
  await editor.getByLabel("Coefficient source").fill("Fixture table 3");
  await editor.getByLabel("Energy formula in joules").nth(2).selectOption("@1");
  await expect(
    editor.locator(".sources").getByRole("button", { name: "Remove" }),
  ).toBeDisabled();
  const guide = editor.locator(".guideEditor");
  await guide.locator("summary").click();
  await guide.getByLabel("Display order").fill("4");
  await guide.getByRole("combobox", { name: "Action icon" }).selectOption("🌱");
  const category = guide.getByRole("group", { name: "Category", exact: true });
  await category.getByLabel("English").fill("Household");
  await category.getByLabel("עברית").fill("בית");
  const evidence = guide.getByRole("group", {
    name: "Photo instructions",
    exact: true,
  });
  await evidence.getByLabel("English").fill("Show the drying rack");
  await evidence.getByLabel("עברית").fill("צלמו את מתקן הייבוש");
  await expect(guide.locator(".guidance")).toContainText(
    "Show the drying rack",
  );
  const builder = editor.locator("section.questions");
  for (const label of ["Add text", "Add checkbox", "Add dropdown"])
    await builder.getByRole("button", { name: label }).click();
  const names = ["Detail", "Confirmed", "Location", "Home", "Office"];
  for (let i = 0; i < names.length; i++) {
    await builder.getByLabel("English").nth(i).fill(names[i]);
    await builder
      .getByLabel("עברית")
      .nth(i)
      .fill(["פרט", "אישור", "מיקום", "בית", "משרד"][i]);
  }
  await builder.getByLabel("Must be checked").check();
  // An answer only the member can give, so the report is sent without a quantity.
  await builder.getByLabel("Required", { exact: true }).first().check();
  await editor.getByLabel("Detail").last().fill("Example");
  await editor.getByLabel("Confirmed").check();
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await editor.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  const form = page.locator(".quick-report");
  const choices = form
    .getByRole("combobox", { name: "Action", exact: true })
    .locator("option");
  await expect(choices.nth(1)).toHaveText("Walking");
  await form
    .getByRole("combobox", { name: "Action", exact: true })
    .selectOption({ index: 2 });
  // No guidance, quantity, question or estimate is asked of the member.
  await expect(form).not.toContainText("Show the drying rack");
  await expect(form.locator("select, textarea, input")).toHaveCount(5);
  const send = form.getByRole("button", { name: "Submit for review" });
  await expect(send).toBeDisabled();
  await form.locator("input[type=file]").setInputFiles({
    name: "proof.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(
        () => document.createElement("canvas").toDataURL().split(",")[1],
      ),
      "base64",
    ),
  });
  await expect(send).toBeEnabled();
  // New reports preselect members. Opting out keeps the proof private below.
  const members = form.getByLabel("Allow sharing with community members");
  await expect(members).toBeChecked();
  await expect(form.getByLabel("Allow sharing with guests")).not.toBeChecked();
  await members.uncheck();
  await send.click();
  await expect(
    form.getByText("Submitted for review", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Founder workspace" }).click();
  await section(page, "review");
  const queue = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Review queue · 1" }) });
  await queue.locator("summary").first().click();
  await expect(queue.locator(".guidance")).toContainText(
    "Show the drying rack",
  );
  // The Founder enters what the member was not asked, before any approval.
  await expect(queue).toContainText("Not yet estimated");
  const evaluate = queue.locator(".evaluate");
  const estimate = evaluate.getByRole("button", { name: "Calculate estimate" });
  await expect(
    queue.getByRole("button", { name: "Approved", exact: true }),
  ).toBeDisabled();
  await evaluate.locator(".entry-unit > summary").click();
  await evaluate
    .getByLabel("Entry unit · Cycles avoided")
    .selectOption({ label: "Pair" });
  await evaluate.getByLabel("Cycles avoided · Pair").fill("0.5");
  await evaluate.getByLabel("Detail").fill("Private answer");
  await expect(estimate).toBeDisabled();
  await evaluate.getByLabel("Confirmed").check();
  await evaluate.getByLabel("Location").selectOption({ label: "Office" });
  await estimate.click();
  await expect(queue.locator(".proofChecks")).toContainText(
    "The action or result is visible",
  );
  await expect(queue).toContainText("1 Pair = 2 count");
  // A written answer stays in sight. A confirmed statement waits under the details.
  const answers = queue.locator(".card > .questions");
  await expect(answers).toContainText("Private answer");
  await expect(answers).not.toContainText("Confirmed");
  await expect(queue.locator(".proofChecks")).not.toBeVisible();
  await queue.locator(".report-details > summary").click();
  await expect(queue.locator(".proofChecks")).toBeVisible();
  await expect(queue.locator(".formulaSummary")).toContainText(
    "Cycles avoided [count] × Dryer saving [J/cycle]",
  );
  await expect(queue.locator(".sources")).toContainText("Fixture table 3");
  await expect(queue.getByText(/Reward rounding/)).toContainText(
    "Nearest 0.001 jAwL",
  );
  await expect(queue.locator(".report-details .questions")).toContainText("Confirmed · Checked");
  await expect(queue.locator(".rewardLimits")).toContainText(
    "Weekly jAwL limit · 12,000",
  );
  const jpeg = await page.evaluate(
    () =>
      document.createElement("canvas").toDataURL("image/jpeg").split(",")[1],
  );
  let reads = 0;
  await page.route("**/storage/v1/object/jawl-proof/fixture.jpg", (route) => {
    expect(route.request().method()).toBe("GET");
    reads++;
    return route.fulfill({
      contentType: "image/jpeg",
      body: reads === 1 ? Buffer.from(jpeg, "base64") : Buffer.from("invalid"),
    });
  });
  await queue.getByText("View proof").click();
  const proof = page.getByRole("dialog", { name: "View proof" });
  await expect(proof.getByRole("img")).toBeVisible();
  await proof.getByText("Enlarge proof").click();
  await expect(proof.getByRole("img")).toHaveClass("enlarged");
  await page.keyboard.press("Escape");
  await expect(proof).toHaveCount(0);
  await queue.getByText("View proof").click();
  await expect(proof.getByRole("alert")).toBeVisible();
  await proof.getByText("Close").click();
  await expect(queue.getByText("Approve photo publication")).toHaveCount(0);
  const approve = queue.getByRole("button", { name: "Approved", exact: true });
  await queue.getByLabel("Optional corrected joules").fill("1000");
  await expect(approve).toBeDisabled();
  await queue.getByLabel("Optional corrected joules").fill("");
  await expect(queue.getByRole("button", { name: "Rejected" })).toBeDisabled();
  await page.route("**/rpc/review_quote", (r) => r.fulfill({ json: 5040 }));
  await page.route("**/rpc/review_report", (r) =>
    r.fulfill({
      status: 400,
      json: { code: "P0001", message: "daily reward limit" },
    }),
  );
  await queue.getByRole("button", { name: "Approved", exact: true }).click();
  await expect(queue.getByText(/Possible repeat claims/)).toBeVisible();
  await expect(queue.getByText(/Daily limit exceeded/)).toBeVisible();
  await expect(queue.locator(".report-details .questions")).toContainText("Location · Office");
});

test("consent follows reading order and unavailable login methods stay hidden", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "הרשמה", exact: true }).click();
  const checkbox = page.getByRole("checkbox", { name: /אני מסכים|I accept/ });
  const atStart = () =>
    checkbox.evaluate((input) => {
      const label = input.closest("label")!;
      const box = input.getBoundingClientRect();
      const bounds = label.getBoundingClientRect();
      const start =
        getComputedStyle(label).direction === "rtl"
          ? bounds.right - box.right
          : box.left - bounds.left;
      return (
        start < 2 &&
        bounds.height >= 44 &&
        document.body.scrollWidth <= innerWidth
      );
    });
  await expect(checkbox).toBeVisible();
  expect(await atStart()).toBeTruthy();
  await page.locator(".locale").click();
  expect(await atStart()).toBeTruthy();
  await expect(
    page.getByPlaceholder("Username", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  await checkbox.locator("..").click();
  await expect(checkbox).toBeChecked();
});

test("unconfigured email and Google are off for a new community", async ({
  page,
}) => {
  await founder(page, "content");
  const studio = page.locator(".studio");
  await studio.getByText("Registration mode", { exact: true }).click();
  for (const name of ["Email", "Continue with Google"]) {
    const method = studio.getByRole("checkbox", { name, exact: true });
    await expect(method).toBeDisabled();
    await expect(method).not.toBeChecked();
  }
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Link Google account" }),
  ).toHaveCount(0);
});

test("duration and power entry units preserve the formula quantities", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("powerHours");
  for (const units of await editor.locator(".entry-unit > summary").all())
    await units.click();
  const duration = editor.getByLabel("Entry unit · Duration");
  await duration.selectOption("min");
  await expect(editor.getByLabel("Duration · min")).toHaveValue("120");
  await editor.getByLabel("Duration · min").fill("90");
  await duration.selectOption("h");
  await expect(editor.getByLabel("Duration · h")).toHaveValue("1.5");
  await editor.getByLabel("Entry unit · Power avoided").selectOption("kW");
  await editor.getByLabel("Power avoided · kW").fill("0.075");
  await editor.getByLabel("Assumptions and sources").fill("Fixture");
  await page.route("**/rpc/preview_action", (r) => {
    const { d, inputs } = r.request().postDataJSON();
    expect(d.fields.map((f: { unit: string }) => f.unit)).toEqual(["W", "h"]);
    expect(inputs).toEqual({ x1: 75, x2: 1.5 });
    return r.fulfill({ json: { joules: "405000", points: "405" } });
  });
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(editor.getByRole("status")).toContainText("405,000 J");
  await duration.selectOption("min");
  await expect(editor.getByRole("status")).toContainText("405,000 J");
  await editor.getByLabel("Duration · min").fill("");
  await expect(
    editor.getByRole("button", { name: "Publish", exact: true }),
  ).toBeDisabled();
});

test("Founder confirms an exact one-time debit and retains the receipt", async ({
  page,
}) => {
  await founder(page, "review");
  const region = page.locator(".corrections");
  await page.route("**/rpc/reward_history", (r) =>
    r.fulfill({
      json: [
        {
          receipt: "9007199254740993",
          report: "fixture",
          member: "Test",
          username: "synthetic",
          action: { he: "הליכה", en: "Walk" },
          version: 1,
          approved: "2026-12-01",
          points: "12000.000",
          corrected: null,
        },
      ],
    }),
  );
  await page.route("**/rpc/correct_reward", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      report_id: "fixture",
      expected_points: "12000.000",
      corrected_points: "11000.125",
      why: "Duplicate portion",
    });
    return r.fulfill({ json: "9007199254740994" });
  });
  await region.locator("summary").click();
  await region.getByText("Load reward history").click();
  await region.getByText("Reduce reward", { exact: true }).click();
  const submit = region.getByText("Review correction");
  const value = region.getByLabel("Final corrected jAwL");
  await value.fill("12000.001");
  await expect(submit).toBeDisabled();
  await value.fill("11000.125");
  await expect(submit).toBeDisabled();
  await region.getByLabel("Reason for correction").fill("Duplicate portion");
  await expect(region).toContainText("999.875 jAwL");
  await submit.click();
  await expect(region.getByRole("status")).toContainText("#9007199254740994");
  await expect(region.getByText("Reduce reward", { exact: true })).toHaveCount(
    0,
  );
});

test("Spiral pinch, drag and tap stay distinct", async ({ page }) => {
  await gallery(page);
  await page.goto("/");
  await page.locator(".locale").click();
  const box = page.locator(".spiral .viewport");
  await box.scrollIntoViewIfNeeded();
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  const rect = (await box.boundingBox())!;
  const x = Math.round(rect.x + rect.width / 2),
    y = Math.round(rect.y + rect.height / 2);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    width: number,
  ) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: width
        ? [
            { id: 1, x: x - width, y },
            { id: 2, x: x + width, y },
          ]
        : [],
    });
  await touch("touchStart", 25);
  await touch("touchMove", 80);
  await touch("touchEnd", 0);
  await expect
    .poll(() => box.evaluate((el) => el.scrollWidth))
    .toBeGreaterThan(600);
  const button = box.getByRole("button", { name: "Shared photo 1" });
  await button.scrollIntoViewIfNeeded();
  const before = await box.evaluate((el) => el.scrollLeft);
  const b = (await button.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 45, b.y + b.height / 2, {
    steps: 5,
  });
  await page.mouse.up();
  await expect
    .poll(() => box.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(before);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("recovery codes clear on hide and late results cannot reappear after navigation", async ({
  page,
}) => {
  await founder(page);
  let resolve!: () => void;
  const hold = new Promise<void>((r) => {
    resolve = r;
  });
  let requests = 0;
  await page.route("**/rpc/new_recovery_codes", async (r) => {
    if (++requests === 2) await hold;
    await r.fulfill({ json: ["synthetic-recovery-fixture"] });
  });
  const account = page.getByRole("button", { name: "Account", exact: true });
  await account.click();
  await page.locator(".account-settings > summary").click();
  const create = page.getByRole("button", { name: /Create recovery codes/ });
  await create.click();
  const secret = page.getByText("synthetic-recovery-fixture");
  await expect(secret).toBeVisible();
  await page.getByText("Hide codes now").click();
  await expect(secret).toHaveCount(0);
  await create.click();
  await expect.poll(() => requests).toBe(2);
  await expect(create).toBeDisabled();
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  const done = page.waitForResponse("**/rpc/new_recovery_codes");
  resolve();
  await done;
  await account.click();
  await page.locator(".account-settings > summary").click();
  await expect(secret).toHaveCount(0);
  await create.click();
  await expect(secret).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(secret).toHaveCount(0);
});

test("refused recovery code rotation explains the limit and shows no codes", async ({
  page,
}) => {
  await founder(page);
  await page.route("**/rpc/new_recovery_codes", (r) =>
    r.fulfill({
      status: 400,
      json: { code: "P0001", message: "try later", details: null, hint: null },
    }),
  );
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.locator(".account-settings > summary").click();
  await page.getByRole("button", { name: /Create recovery codes/ }).click();
  await expect(
    page.getByText(/Too many code changes in the last hour/),
  ).toBeVisible();
  await expect(page.getByText(/existing codes were not changed/)).toBeVisible();
  await expect(page.getByText("Hide codes now")).toHaveCount(0);
});

test("personal gallery scopes date, category and consent before paging", async ({
  page,
}) => {
  await founder(page);
  const requests: URLSearchParams[] = [];
  await page.route("**/rest/v1/reports?*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    if (!q.has("contributor")) return route.fulfill({ json: [] });
    requests.push(q);
    const filtered = q.has("status");
    const offset = Number(q.get("offset"));
    const total = filtered ? 1 : 25;
    const json = Array.from(
      { length: Math.min(total - offset, 24) },
      (_, i) => ({
        id: String(offset + i),
        version: 1,
        submitted_at: "2026-12-03T12:00Z",
        status: "rejected",
        share_members: false,
        share_guests: false,
        description: "Private proof number " + (offset + i + 1),
        profiles: { display_name: "Me" },
        inputs: {},
        estimate: { joules: "1", points: "0.001" },
        action_versions: {
          definition: {
            name: { en: "Walk", he: "הליכה" },
            fields: [],
            formula: 1,
            guide: { category: { en: "Travel", he: "נסיעות" } },
          },
        },
      }),
    );
    return route.fulfill({
      json,
      headers: {
        "Content-Range":
          offset + "-" + (offset + json.length - 1) + "/" + total,
      },
    });
  });
  await page.evaluate(() => window.dispatchEvent(new Event("reports-change")));
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await page.getByText("My reports · 25", { exact: true }).click();
  await page.getByText("Older reports").click();
  await page.getByText("Filter photos and reports", { exact: true }).click();
  await expect(
    page.getByText("Private proof number 25", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Report status").selectOption("rejected");
  await page.getByLabel("Sharing consent").selectOption("proofOnly");
  await page.getByLabel("Exact category").fill("Travel");
  await page.getByLabel("Submitted from").fill("2026-12-03");
  await page.getByLabel("Submitted through").fill("2026-12-02");
  await expect(page.getByText("Apply filters")).toBeDisabled();
  await page.getByLabel("Submitted through").fill("2026-12-03");
  await page.getByText("Apply filters").click();
  await expect(page.getByText("My reports · 1", { exact: true })).toBeVisible();
  const q = requests.at(-1)!;
  expect(q.get("offset")).toBe("0");
  expect(q.get("status")).toBe("eq.rejected");
  expect(q.get("select")).toContain("action_versions!inner");
  expect(q.get("action_versions.definition->guide->category->>en")).toBe(
    "eq.Travel",
  );
  expect(q.get("contributor")).toBe("eq.owner");
  expect(q.get("share_members")).toBe("eq.false");
  expect(q.get("share_guests")).toBe("eq.false");
  expect(q.getAll("submitted_at")).toEqual(
    await page.evaluate(() => [
      "gte." + new Date("2026-12-03T00:00").toISOString(),
      "lt." + new Date("2026-12-04T00:00").toISOString(),
    ]),
  );
  await page.getByText("Clear filters").click();
  await expect(
    page.getByText("My reports · 25", { exact: true }),
  ).toBeVisible();
});

test("Founder publishes only voting policy arguments and validates strict thresholds", async ({
  page,
}) => {
  await founder(page);
  let policy = {
    community_id: "fixture",
    version: 2,
    model: "linear",
    days: 7,
    threshold: 50,
    quorum: 20,
    changes: true,
  };
  await page.route("**/rest/v1/voting_policies?*", (r) =>
    r.fulfill({ json: [policy] }),
  );
  await page.route("**/rpc/set_voting_policy", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toEqual({
      c: expect.any(String),
      expected: 2,
      model: "earned",
      days: 365,
      threshold: 50.5,
      quorum: 100,
      changes: false,
    });
    policy = { ...policy, ...body, version: 3 };
    return r.fulfill({ json: 3 });
  });
  await page.getByRole("button", { name: "Votes", exact: true }).click();
  await page.getByText("Voting policy · v2").click();
  const panel = page
    .locator("details")
    .filter({ has: page.getByText("Voting policy · v2") })
    .last();
  const save = panel.getByRole("button", { name: "Publish", exact: true });
  await panel.getByLabel("Weighting method").selectOption("earned");
  for (const [name, bad, good] of [
    ["Days", "1.5", "365"],
    ["Quorum (%)", "", "100"],
    ["Support threshold (%)", "100", "50.5"],
  ]) {
    await panel.getByLabel(name).fill(bad);
    await expect(save).toBeDisabled();
    await panel.getByLabel(name).fill(good);
    await expect(save).toBeEnabled();
  }
  await panel.getByLabel("Allow vote changes").uncheck();
  await save.click();
  await expect(page.getByText("Voting policy · v3")).toBeVisible();
});

test("guest preferences survive reload and return to the Founder's with their own controls", async ({
  page,
}) => {
  await page.route("**/rpc/read_config", (r) =>
    r.fulfill({
      json: { public: { appearance: { scheme: "light", language: "en" } } },
    }),
  );
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "en");
  await page.getByLabel("Theme in this browser").selectOption("dark");
  await page.locator(".locale").click();
  await page.reload();
  await expect(root).toHaveAttribute("dir", "rtl");
  await expect(root).toHaveAttribute("data-scheme", "dark");
  await expect(page.locator("main")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator(".preferences > *")).toHaveCount(3);
  await page.getByLabel("ערכת נושא בדפדפן זה").selectOption("");
  await page.locator(".locale").click();
  await expect(root).toHaveAttribute("dir", "ltr");
  await expect(root).toHaveAttribute("data-scheme", "light");
  await page.reload();
  await expect(root).toHaveAttribute("lang", "en");
  await expect(page.getByLabel("Theme in this browser")).toHaveValue("");
});

test("Spiral discovery separates pending energy from zero and updates the same photo", async ({
  page,
}) => {
  await founder(page);
  await gallery(page);
  let state = "pending";
  await page.route("**/rpc/spiral", (route) => {
    const photo = {
      key: "same",
      name: "Synthetic",
      submitted: "2026-12-01",
      assessment: state,
      joules: state === "approved" ? "2100" : null,
      points: state === "approved" ? "0" : null,
    };
    const legacy = {
      ...photo,
      assessment: undefined,
      joules: "4800",
      points: "4.8",
      action: { he: "הליכה", en: "Walking" },
    };
    return route.fulfill({
      json: {
        photos: [legacy, photo],
        members: 1,
        actions: 0,
        issued: "0",
        energy: {},
      },
    });
  });
  await page.getByRole("button", {name:"Spiral", exact:true}).click();
  await page.evaluate(() => window.dispatchEvent(new Event("reports-change")));
  const entry = page.locator(".spiral .orbit button");
  const modal = page.getByRole("dialog");
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(modal).toContainText("Energy assessment pending");
  await expect(modal).not.toContainText("jAwL");
  await page.keyboard.press("Escape");
  await page.locator(".locale").click();
  await entry.click();
  await expect(modal).toContainText("הערכת החיסכון באנרגיה ממתינה לבדיקה");
  await page.keyboard.press("Escape");
  await page.locator(".locale").click();
  for (const [next, label] of [
    ["rejected", "Energy assessment rejected"],
    ["undetermined", "Energy savings could not be established"],
    ["approved", "2.1 kJ · 0 jAwL"],
  ]) {
    state = next;
    const refreshed = page.waitForResponse("**/rpc/spiral");
    await page.evaluate(() =>
      window.dispatchEvent(new Event("reports-change")),
    );
    await refreshed;
    await expect(entry).toHaveCount(1);
    await entry.click();
    await expect(modal).toContainText(label);
    if (next !== "approved") await expect(modal).not.toContainText("jAwL");
    await page.keyboard.press("Escape");
  }
});

test("Founder enables discovery and a description plus photo suffices without a catalog", async ({
  page,
}) => {
  await founder(page, "energy");
  let policy: any;
  let original: any;
  let uploads = 0;
  await page.route("**/rest/v1/discovery_policies?*", (r) =>
    r.fulfill({ json: policy ? [policy] : [] }),
  );
  await page.route("**/rest/v1/discoveries?*", (r) =>
    r.fulfill({ json: original ? [original] : [] }),
  );
  await page.route("**/rpc/set_discovery_policy", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toMatchObject({ expected: 0, enabled: true, daily_limit: 2 });
    policy = { ...body, version: 1 };
    return r.fulfill({ json: 1 });
  });
  await page.route("**/storage/v1/object/jawl-proof/**", (r) => {
    uploads++;
    return r.fulfill({ json: { Key: "fixture.jpg" } });
  });
  let verifiedId: string;
  await page.route("**/functions/v1/verify-proof", (r) => {
    expect(uploads).toBeTruthy();
    verifiedId = r.request().postDataJSON().request_id;
    return r.fulfill({ json: { verified: true } });
  });
  await page.route("**/rpc/submit_discovery", (r) => {
    expect(r.request().postDataJSON().request_id).toBe(verifiedId);
    const body = r.request().postDataJSON();
    expect(body).toEqual({
      c: expect.any(String),
      request_id: expect.any(String),
      description: "Collected garden waste",
      share_members: true,
      share_guests: false,
    });
    original = {
      ...body,
      id: body.request_id,
      submitted_at: new Date().toISOString(),
      discovery_withdrawals: null,
    };
    return r.fulfill({ json: body.request_id });
  });
  await page.route("**/rpc/withdraw_discovery", (r) => {
    expect(r.request().postDataJSON()).toEqual({ event_id: original.id });
    original.discovery_withdrawals = { withdrawn_at: new Date().toISOString() };
    return r.fulfill({ status: 204 });
  });
  const settings = page.locator(".discoveryPolicy");
  await settings.locator("summary").click();
  const publish = settings.getByText("Publish discovery settings");
  await expect(settings.getByRole("checkbox")).not.toBeChecked();
  await expect(publish).toBeDisabled();
  await settings.getByRole("checkbox").check();
  await settings.getByRole("spinbutton").fill("2");
  await publish.click();
  await expect(settings.locator("summary")).toContainText("v1");
  // The same values cannot be published twice; changing back disables it again.
  await expect(publish).toBeDisabled();
  await settings.getByRole("spinbutton").fill("3");
  await expect(publish).toBeEnabled();
  await settings.getByRole("spinbutton").fill("2");
  await expect(publish).toBeDisabled();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  const form = page.locator(".discoveries");
  await form.locator("summary").click();
  const send = form.getByRole("button", { name: "Submit for review" });
  await form.getByLabel("Required proof photo").setInputFiles({
    name: "fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(
        () => document.createElement("canvas").toDataURL().split(",")[1],
      ),
      "base64",
    ),
  });
  await expect(send).toBeDisabled();
  await form.getByLabel("Action description").fill("Collected garden waste");
  const members = form.getByLabel("Allow sharing with members");
  const guests = form.getByLabel("Also allow guest viewing");
  await expect(members).toBeChecked();
  await expect(guests).not.toBeChecked();
  await members.uncheck();
  await expect(guests).toBeDisabled();
  await members.check();
  await expect(guests).not.toBeChecked();
  await send.click();
  await expect(form.locator("article")).toContainText(
    "Energy assessment pending",
  );
  expect(uploads).toBe(1);
  let response: unknown = null;
  await page.route("**/rest/v1/energy_assessments?*", (r) =>
    r.fulfill({
      json: [
        {
          id: "question",
          created_at: "2026-12-18",
          kind: "question",
          evidence: { question: "Duration?" },
          assessment_answers: response,
        },
      ],
    }),
  );
  await page.route("**/rpc/answer_assessment", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      a: "question",
      body: "One hour",
    });
    response = { answer: "One hour" };
    return r.fulfill({ status: 204 });
  });
  await form.getByText("Assessments and information requests").click();
  await form.locator(".assessmentRecord summary").click();
  await form.getByLabel("Reply without identifying details").fill("One hour");
  await form.getByText("Send reply").click();
  await expect(form.locator(".assessmentRecord")).toContainText("One hour");
  await form.getByText("Withdraw sharing").click();
  await expect(form.locator("article")).toContainText("Private proof");
  await form.getByText("Submit another discovery").click();
  await expect(form.getByLabel("Action description")).toHaveValue("");
  await page.locator(".locale").click();
  await expect(form.locator("article")).toContainText(
    "הערכת החיסכון באנרגיה ממתינה לבדיקה",
  );
});

test("Founder must inspect a discovery before approving photo alone", async ({
  page,
}) => {
  await founder(page, "review");
  let approved = false;
  const jpeg = await page.evaluate(
    () =>
      document.createElement("canvas").toDataURL("image/jpeg").split(",")[1],
  );
  await page.route("**/storage/v1/object/jawl-proof/example.jpg", (r) =>
    r.fulfill({ contentType: "image/jpeg", body: Buffer.from(jpeg, "base64") }),
  );
  await page.route("**/rest/v1/discoveries?*", (r) => {
    const q = new URL(r.request().url()).searchParams;
    if (q.has("contributor")) return r.fulfill({ json: [] });
    if (!q.has("share_members")) return r.fulfill({ json: [] });
    expect(q.get("share_members")).toBe("eq.true");
    expect(q.get("discovery_publications")).toBe("is.null");
    expect(q.get("discovery_withdrawals")).toBe("is.null");
    return r.fulfill({
      json: approved
        ? []
        : [
            {
              id: "fixture",
              submitted_at: "2026-12-14",
              description: "Unmeasured garden activity",
              share_guests: false,
              proof: "example.jpg",
            },
          ],
    });
  });
  await page.route("**/rpc/review_discovery_photo", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      event_id: "fixture",
      approve: true,
      why: "Checked privacy",
    });
    approved = true;
    return r.fulfill({ status: 204 });
  });
  const queue = page.locator(".discoveryQueue");
  await queue.locator("summary").click();
  await expect(queue).toContainText("Members only");
  const approve = queue.getByText("Approve photo only");
  await queue
    .getByLabel("Decision reason visible to contributor")
    .fill("Checked privacy");
  await expect(approve).toBeDisabled();
  await queue.getByText("View proof").click();
  const proofPhoto = page.getByRole("dialog").getByRole("img");
  await expect(proofPhoto).toBeVisible();
  // A visible image box can still be waiting for its bytes.
  await proofPhoto.evaluate((img: HTMLImageElement) => img.decode());
  await expect(approve).toBeEnabled();
  await page.keyboard.press("Escape");
  await approve.click();
  await expect(queue.locator("article")).toHaveCount(0);
  expect(approved).toBe(true);
});

test("community estimates and requests use a pending photo and never issue rewards", async ({
  page,
}) => {
  await founder(page, "energy");
  await gallery(page);
  let rule: any;
  const entries: any[] = [];
  await page.route("**/rpc/spiral", (r) =>
    r.fulfill({
      json: {
        photos: [
          {
            key: "shared",
            name: "Member",
            submitted: "2026-12-18",
            assessment: "pending",
          },
        ],
        members: 2,
        issued: "0",
        actions: 0,
        energy: {},
      },
    }),
  );
  await page.route("**/rest/v1/assessment_policies?*", (r) =>
    r.fulfill({ json: rule ? [rule] : [] }),
  );
  await page.route("**/rpc/set_assessment_policy", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toMatchObject({
      estimates: true,
      questions: true,
      notices: true,
      expected: 0,
      daily_limit: 4,
    });
    rule = { ...body, version: 1 };
    return r.fulfill({ json: 1 });
  });
  await page.route("**/rest/v1/energy_assessments?*", (r) =>
    r.fulfill({ json: entries }),
  );
  await page.route("**/rpc/submit_assessment", (r) => {
    const body = r.request().postDataJSON();
    expect(body.photo).toBe("shared");
    expect(body).not.toHaveProperty("points");
    entries.push({
      ...body,
      assessor: "owner",
      id: body.request_id,
      created_at: "2026-12-18",
    });
    return r.fulfill({ json: body.request_id });
  });
  const settings = page.locator(".assessmentPolicy");
  await settings.locator("summary").click();
  for (const check of [
    "Allow proposed estimates",
    "Allow information requests",
    "Notify contributor and Founder",
  ])
    await settings.getByLabel(check).check();
  await settings.getByRole("spinbutton").fill("4");
  await settings.getByText("Publish participation rules").click();
  await expect(settings.locator("summary")).toContainText("v1");
  await page.getByRole("button", {name:"Spiral", exact:true}).click();
  await page.evaluate(() => window.dispatchEvent(new Event("reports-change")));
  await page.locator(".spiral .orbit button").click();
  const modal = page.getByRole("dialog");
  await modal.getByText("Request more information").click();
  await modal.getByLabel("What information is missing?").fill("Duration?");
  await modal.getByText("Send for Founder review").click();
  await expect(modal.locator(".assessmentRecord")).toHaveCount(1);
  expect(entries[0]).toMatchObject({
    kind: "question",
    joules: null,
    evidence: { question: "Duration?" },
  });
  await modal.getByText("Propose energy savings").click();
  await modal.getByLabel("Proposed joules saved").fill("2500");
  for (const [k, value] of Object.entries({
    formula: "25 x 100",
    measurements: "100 s",
    assumptions: "25 W",
    references: "test source",
    comments: "<strong>Plain text</strong>",
  })) {
    await modal.locator('textarea[name="' + k + '"]').fill(value);
  }
  await modal.getByText("Send for Founder review").click();
  await expect(modal.locator(".assessmentRecord")).toHaveCount(2);
  expect(entries[1].request_id).not.toBe(entries[0].request_id);
  expect(entries[1]).toMatchObject({ kind: "estimate", joules: "2500" });
  await modal.locator(".assessmentRecord").last().locator("summary").click();
  await expect(modal).toContainText("<strong>Plain text</strong>");
  await page.route("**/rpc/revise_assessment", (r) => {
    const data = r.request().postDataJSON();
    expect(data.a).toBe(entries[1].id);
    expect(data.joules).toBe("2600");
    entries[1].next = { successor: data.request_id };
    entries.push({
      ...entries[1],
      ...data,
      id: data.request_id,
      next: null,
      prior: { previous: data.a },
    });
    return r.fulfill({ json: data.request_id });
  });
  await modal.getByText("Revise estimate").click();
  await expect(modal.getByLabel("Proposed joules saved")).toHaveValue("2500");
  await modal.getByLabel("Proposed joules saved").fill("2600");
  await modal.getByText("Send for Founder review").click();
  await expect(modal.locator(".assessmentRecord")).toHaveCount(3);
  await expect(modal.locator(".assessmentRecord").last()).toContainText(
    "Revises",
  );
  await expect(modal).toContainText("Energy assessment pending");
});

test("Founder combines estimates, revises the calculation and confirms exact credit", async ({
  page,
}) => {
  await founder(page, "review");
  let terms: any;
  let decision: any;
  const jpeg = await page.evaluate(
    () =>
      document.createElement("canvas").toDataURL("image/jpeg").split(",")[1],
  );
  await page.route("**/storage/v1/object/jawl-proof/test.jpg", (r) =>
    r.fulfill({ contentType: "image/jpeg", body: Buffer.from(jpeg, "base64") }),
  );
  await page.route("**/rest/v1/discovery_rewards?*", (r) =>
    r.fulfill({ json: terms ? [terms] : [] }),
  );
  await page.route("**/rpc/set_discovery_rewards", (r) => {
    const body = r.request().postDataJSON();
    expect(body).toMatchObject({
      expected: 0,
      rate: "1000",
      cap: "5",
      rounding: "nearest",
      daily: "10",
      weekly: "30",
    });
    terms = { ...body, version: 1 };
    return r.fulfill({ json: 1 });
  });
  await page.route("**/rest/v1/discoveries?*", (r) => {
    const q = new URL(r.request().url()).searchParams;
    const row = {
      id: "event",
      photo_key: "key",
      proof: "test.jpg",
      description: "Synthetic activity",
      submitted_at: "2026-12-18",
      details: {},
      memberships: { profiles: { display_name: "Synthetic member" } },
    };
    if (q.has("contributor"))
      return r.fulfill({
        json: decision
          ? [
              {
                ...row,
                discovery_energy: {
                  outcome: "approved",
                  joules: "2750",
                  points: "2.750",
                  policy: 1,
                  why: decision.why,
                },
              },
            ]
          : [],
      });
    return r.fulfill({ json: decision ? [] : [row] });
  });
  const evidence = {
    formula: "25 x 100",
    assumptions: "25 W",
    measurements: "100 s",
    references: "fixture",
  };
  let moderation: any[] = [];
  await page.route("**/rest/v1/energy_assessments?*", (r) =>
    r.fulfill({
      json: ["one", "two"].map((id) => ({
        id,
        kind: "estimate",
        created_at: "2026-12-17",
        joules: "2500",
        evidence,
        assessment_moderation: id === "one" ? moderation : [],
      })),
    }),
  );
  await page.route("**/rpc/moderate_assessment", (r) => {
    const body = r.request().postDataJSON();
    expect(body.expected).toBe(moderation.length);
    moderation.unshift({
      version: body.expected + 1,
      reason: body.why,
      hidden: body.hide,
    });
    return r.fulfill({ json: moderation.length });
  });
  await page.route("**/rpc/discovery_quote", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      event_id: "event",
      energy: "2750",
      expected: 1,
    });
    return r.fulfill({ json: "2.750" });
  });
  await page.route("**/rpc/decide_energy", (r) => {
    decision = r.request().postDataJSON();
    return r.fulfill({ json: "2.750" });
  });
  const review = page.locator(".energyReview");
  await review.locator(":scope > summary").click();
  await review.getByText("Discovery reward policy · v0").click();
  await review.getByLabel("jAwL cap per report").fill("5");
  await review.getByLabel("Daily jAwL limit").fill("10");
  await review.getByLabel("Weekly jAwL limit").fill("30");
  await review.getByText("Publish reward policy").click();
  await expect(review).toContainText("Discovery reward policy · v1");
  await review.getByText("View proof").click();
  const proofPhoto = page.getByRole("dialog").getByRole("img");
  await expect(proofPhoto).toBeVisible();
  // A visible image box can still be waiting for its bytes.
  await proofPhoto.evaluate((img: HTMLImageElement) => img.decode());
  await page.keyboard.press("Escape");
  const records = review.locator(".assessmentRecord");
  await records.first().locator("summary").click();
  await records
    .first()
    .getByLabel("Private moderation reason")
    .fill("Check source");
  await records.first().getByText("Hide from members").click();
  await expect(records.first().getByText("Restore for members")).toBeVisible();
  await expect(
    records.first().getByText("Copy into final calculation"),
  ).toHaveCount(0);
  await records
    .first()
    .getByLabel("Private moderation reason")
    .fill("Verified");
  await records.first().getByText("Restore for members").click();
  await records.first().getByText("Copy into final calculation").click();
  await records.last().locator("summary").click();
  await records.last().getByLabel("Use estimate as a source").check();
  await review.getByLabel("Final joules saved").fill("2750");
  await review.getByLabel("Calculation formula").fill("25 x 110");
  await review.getByLabel("Measurements and units").fill("110 s");
  await review.getByLabel("Decision reason").fill("Corrected duration");
  const dialogs: string[] = [];
  page.on("dialog", (d) => dialogs.push(d.message()));
  await review.getByText("Review and confirm decision").click();
  await expect(review.locator("article")).toHaveCount(0);
  expect(dialogs.join(" ")).toContain("2.75 kJ · 2.75 jAwL");
  expect(decision).toEqual({
    decision: "approved",
    energy: "2750",
    expected: 1,
    expected_points: "2.750",
    sources: ["one", "two"],
    event_id: "event",
    boundary: "electricity",
    why: "Corrected duration",
    calculation: { ...evidence, formula: "25 x 110", measurements: "110 s" },
  });
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await page.locator(".discoveries > summary").click();
  await expect(page.locator(".discoveries article")).toContainText(
    "2.75 kJ · 2.75 jAwL",
  );
});

test("discovery promotion keeps private notes out of the draft and requires an exact preview", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer");
  const discovery = "42000000-0000-0000-0000-000000000005";
  await page.route("**/rest/v1/discovery_energy?*", (r) => {
    expect(
      new URL(r.request().url()).searchParams.get("discovery_promotions"),
    ).toBe("is.null");
    return r.fulfill({
      json: [
        {
          discovery,
          reviewed_at: "2026-12-18T00:00:00Z",
          boundary: "electricity",
          joules: "5040000.00",
          calculation: {
            formula: "private equation",
            assumptions: "private note",
            measurements: "1 cycle",
            references: "private research",
          },
        },
      ],
    });
  });
  let match = false;
  await page.route("**/rpc/preview_action", (r) =>
    r.fulfill({
      json: { joules: match ? "5040000" : "5039999", points: "5040" },
    }),
  );
  let saved: any;
  await page.route("**/rpc/promote_discovery", (r) => {
    saved = r.request().postDataJSON();
    return r.fulfill({ json: 1 });
  });
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("quantityCoeff");
  await editor.getByText("Create draft from approved calculation").click();
  await editor.getByText("Link calculation to this draft").click();
  await expect(editor.getByText("private equation")).toBeVisible();
  await editor
    .getByLabel("Assumptions and sources")
    .fill("Synthetic local check");
  await editor
    .getByLabel("Scientific references (required)")
    .fill("Approved public source");
  const preview = editor.getByRole("button", { name: "Calculate estimate" });
  const save = editor.getByRole("button", { name: "Save draft", exact: true });
  await preview.click();
  await expect(editor.getByRole("status")).toContainText("5,039,999 J");
  await expect(save).toBeDisabled();
  match = true;
  await preview.click();
  await expect(save).toBeEnabled();
  await expect(
    editor.getByRole("button", { name: "Publish", exact: true }),
  ).toBeDisabled();
  await save.click();
  await expect(editor.getByText("private equation")).toHaveCount(0);
  expect(saved.event_id).toBe(discovery);
  expect(saved.d.active).toBe(false);
  expect(saved.d.references).toBe("Approved public source");
  expect(JSON.stringify(saved)).not.toContain("private");
});

test("Founder changes the shared photo quota with the current version", async ({
  page,
}) => {
  await founder(page, "energy");
  await page.route("**/rest/v1/upload_limits?*", (r) =>
    r.fulfill({ json: [{ version: 3, daily: 17 }] }),
  );
  await page.route("**/rpc/set_upload_limit", (r) => {
    expect(r.request().postDataJSON()).toMatchObject({ expected: 3, daily: 7 });
    return r.fulfill({ json: 4 });
  });
  await page.getByText("Photo upload limit").click();
  const daily = page.getByLabel("Photos per account per day");
  await expect(daily).toHaveValue("17");
  const save = page.getByRole("button", { name: "Save upload limit" });
  await expect(save).toBeDisabled();
  await daily.fill("7");
  await save.click();
  await expect(page.getByText(/Photo upload limit.*v4/)).toBeVisible();
  await expect(daily).toHaveValue("7");
  await expect(save).toBeDisabled();
});

test("Founder adds a conditional result, changes the threshold and previews again", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("quantityCoeff");
  await editor
    .getByLabel("Assumptions and sources")
    .fill("Synthetic threshold");
  const operator = editor.getByLabel("Energy formula in joules").first();
  await operator.selectOption("if_gte");
  const threshold = editor
    .getByRole("group", { name: "Threshold value" })
    .getByLabel("Constant");
  const preview = editor.getByRole("button", { name: "Calculate estimate" });
  const publish = editor.getByRole("button", { name: "Publish", exact: true });
  let checked = 0;
  await page.route("**/rpc/preview_action", (r) => {
    const { d } = r.request().postDataJSON();
    checked++;
    expect(d.formula).toEqual([
      "if_gte",
      "x1",
      checked,
      ["*", "x1", 5040000],
      0,
    ]);
    return r.fulfill({
      json: {
        joules: checked === 1 ? "5040000" : "0",
        points: checked === 1 ? "5040" : "0",
      },
    });
  });
  await preview.click();
  await expect(publish).toBeEnabled();
  await threshold.fill("2");
  await expect(publish).toBeDisabled();
  await expect(editor.locator(".formulaSummary")).toContainText("≥ 2 then");
  await preview.click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "0 MJ",
    "0 jAwL",
  ]);
  await operator.selectOption("if_gt");
  await expect(publish).toBeDisabled();
  await expect(editor.locator(".formulaSummary")).toContainText("> 2 then");
  await expect(editor.locator(".formulaSummary")).toContainText("5040000");
});

test("Designer explains incompatible units and missing conversions", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer");
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("powerHours");
  let message = "incompatible formula units";
  await page.route("**/rpc/preview_action", (r) =>
    r.fulfill({ status: 400, json: { code: "P0001", message } }),
  );
  const preview = editor.getByRole("button", { name: "Calculate estimate" });
  await preview.click();
  await expect(editor.getByRole("alert")).toContainText("Units do not match");
  message = "formula must yield joules";
  await preview.click();
  await expect(editor.getByRole("alert")).toContainText("watt-hours by 3600");
  await expect(
    editor.getByRole("button", { name: "Publish", exact: true }),
  ).toBeDisabled();
  await page.locator(".locale").click();
  await expect(editor.getByRole("alert")).toContainText(
    "התוצאה חייבת להיות בג׳אול",
  );
});

test("Catalog policies preview and save independently before explicit action binding", async ({
  page,
}) => {
  await founder(page, "energy");
  const editor = page.locator(".designer"),
    policy = editor.locator(".catalogRewards");
  const terms = {
    rate: 1000,
    cap: 2,
    dailyCap: 3,
    weeklyCap: 7,
    rounding: "down",
  };
  await page.route("**/rest/v1/catalog_rewards?*", (r) =>
    r.fulfill({ json: [] }),
  );
  await page.route("**/rpc/preview_catalog_reward", (r) =>
    r.fulfill({ json: "1.234" }),
  );
  await page.route("**/rpc/save_catalog_reward", (r) => {
    expect(r.request().postDataJSON()).toMatchObject({
      terms,
      joules: "1234.9",
      expected: 0,
      confirmed: "1.234",
    });
    return r.fulfill({ json: 1 });
  });
  await page.route("**/rpc/preview_action", (r) => {
    expect(r.request().postDataJSON().d).toMatchObject({
      ...terms,
      rewardPolicy: 1,
    });
    return r.fulfill({ json: { joules: "5040000", points: "2" } });
  });
  await editor.locator(":scope > summary").click();
  await editor
    .getByRole("combobox", { name: "New action from template" })
    .selectOption("quantityCoeff");
  await policy.locator("summary").click();
  await policy.getByLabel("jAwL cap per report").fill("2");
  await policy.getByLabel("Daily jAwL limit").fill("3");
  await policy.getByLabel("Weekly jAwL limit").fill("1");
  await policy.getByLabel("Reward rounding").selectOption("down");
  const preview = policy.getByText("Preview policy reward"),
    save = policy.getByText("Save new policy version");
  await expect(preview).toBeDisabled();
  await policy.getByLabel("Weekly jAwL limit").fill("7");
  await preview.click();
  await expect(save).toBeEnabled();
  await policy.getByLabel("Sample savings in joules").fill("1234.9");
  await expect(save).toBeDisabled();
  await preview.click();
  await save.click();
  const apply = policy.getByText(/Apply to current action/);
  await expect(apply).toBeVisible();
  const actionTerms = editor.getByRole("group", {
    name: "Action reward terms",
    exact: true,
  });
  await expect(actionTerms.getByLabel("Reward rounding")).toBeEnabled();
  await apply.click();
  await expect(actionTerms.getByLabel("Reward rounding")).toBeDisabled();
  await policy.locator("summary").click();
  await editor.getByText("Calculate estimate", { exact: true }).click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "5.04 MJ · 1.4 kWh",
    "2 jAwL",
  ]);
  await editor.getByText(/Use individual action terms/).click();
  await expect(
    editor.getByRole("button", { name: "Publish", exact: true }),
  ).toBeDisabled();
  await page.locator(".locale").click();
  await expect(policy.locator("summary")).toContainText("מדיניות תגמול לקטלוג");
});

test("Currency Policy previews, confirms and reloads global versions in both languages", async ({
  page,
}) => {
  await founder(page, "energy");
  const rows: any[] = [
    {
      version: 1,
      rate: 1000,
      fixed: null,
      per_day: null,
      created_at: "2026-12-19T00:00:00Z",
    },
  ];
  const sent = [
    { expected: 1, new_rate: "1000000", new_fixed: null, new_per_day: null },
    { expected: 2, new_rate: "1000000", new_fixed: "1", new_per_day: 5 },
  ];
  await page.route("**/rest/v1/currency_rates?*", (r) =>
    r.fulfill({ json: rows }),
  );
  await page.route("**/rpc/set_reward_rule", (r) => {
    const body = r.request().postDataJSON();
    const version = body.expected + 1;
    expect(body).toMatchObject({ ...sent[body.expected - 1], confirmed: true });
    rows.unshift({
      ...rows[0],
      version,
      rate: 1000000,
      fixed: body.new_fixed && Number(body.new_fixed),
      per_day: body.new_per_day,
    });
    return r.fulfill({ json: version });
  });
  const box = page.locator(".currencyPolicy");
  await box.getByText("Currency Policy", { exact: true }).click();
  await expect(box.getByText(/Current rule/)).toContainText("1,000 J");
  const field = box.getByLabel("Joules per jAwL"),
    save = box.getByRole("button", { name: "Publish", exact: true });
  for (const value of ["0", "-1", "0.0001", "1000000000001", "1000"]) {
    await field.fill(value);
    await expect(save).toBeDisabled();
  }
  await field.fill("1000000");
  await expect(box.getByRole("status")).toContainText("≈ 1 jAwL");
  page.removeAllListeners("dialog");
  page.once("dialog", (d) => d.dismiss());
  await save.click();
  expect(rows).toHaveLength(1);
  page.once("dialog", (d) => d.accept());
  await save.click();
  await expect(box.getByText(/Current rule/)).toContainText(
    "v2 · 1 jAwL = 1,000,000 J",
  );
  await box.getByLabel("Reward method").selectOption("fixed");
  await expect(box.getByLabel("jAwL for each report")).toHaveValue("1");
  const most = box.getByLabel(/Most reports per member per day/);
  for (const value of ["0", "1001", "1.5"]) {
    await most.fill(value);
    await expect(save).toBeDisabled();
  }
  await most.fill("5");
  page.once("dialog", (d) => d.accept());
  await save.click();
  await expect(box.getByText(/Current rule/)).toContainText(
    "v3 · Fixed per approved report · 1 jAwL · Most reports per member per day · 5",
  );
  await page.locator(".locale").click();
  await expect(box.locator("summary").first()).toHaveText("מדיניות המטבע");
});

test("Studio schedules only the previewed saved draft and cancels in Hebrew", async ({
  page,
}) => {
  await founder(page, "content");
  const studio = page.locator(".studio"),
    panel = studio.locator(".schedule");
  let history: any[] = [];
  await page.route("**/rest/v1/config_schedule?*", (r) =>
    r.fulfill({ json: history }),
  );
  await page.route("**/rpc/schedule_config", (r) => {
    expect(r.request().postDataJSON()).toMatchObject({
      expected: 1,
      due_at: "2099-02-02T15:30:00.000Z",
    });
    history = [
      { id: "abc", draft: 1, due_at: "2099-02-02T15:30:00Z", state: "pending" },
    ];
    return r.fulfill({ json: "abc" });
  });
  await page.route("**/rpc/cancel_config", (r) => {
    expect(r.request().postDataJSON().job).toBe("abc");
    history[0].state = "cancelled";
    return r.fulfill({ status: 204 });
  });
  await page.getByLabel("Application name").fill("Future");
  await studio.getByText("Save draft").click();
  await expect(studio.locator(".preview h1")).toContainText("Future");
  const time = panel.getByLabel(/Publication date/),
    schedule = panel.getByText(/Schedule draft/);
  await time.fill("2001-02-02T15:30");
  await expect(schedule).toBeDisabled();
  await time.fill("2099-02-02T15:30");
  await schedule.click();
  await expect(panel.getByText(/Scheduled ·/)).toContainText("15:30 UTC");
  await page.locator(".locale").click();
  await panel.getByText("ביטול הפרסום המתוזמן").click();
  await expect(panel.getByText(/בוטל/)).toBeVisible();
  await page.locator(".locale").click();
  await page.getByLabel("Application name").fill("Unsaved");
  await expect(schedule).toHaveCount(0);
  await expect(page.locator("main > header h1")).toHaveAccessibleName("jAwL");
});

test("Founder can switch between guided and advanced editing without losing inputs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await founder(page, "energy");
  await page.route("**/rpc/preview_action", (route) =>
    route.fulfill({
      json: { joules: "5040000", points: "5040", boundary: "electricity" },
    }),
  );
  const editor = page.locator(".designer");
  await editor.locator("summary").first().click();
  await editor.getByLabel("Guided action editing").check();
  await editor
    .getByLabel("New action from template")
    .selectOption("quantityCoeff");
  await editor.getByRole("button", { name: "Next step" }).click();
  await expect(
    editor.getByRole("button", { name: "Measurements and calculation" }),
  ).toHaveAttribute("aria-current", "step");
  await editor.getByRole("button", { name: "Next step" }).click();
  await editor.getByRole("button", { name: "Calculate estimate" }).click();
  await expect(editor.locator(".quote dd")).toHaveText([
    "5.04 MJ · 1.4 kWh",
    "5,040 jAwL",
  ]);
  await page.locator(".locale").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    editor.getByRole("button", { name: "תגמול, תצוגה מקדימה ופרסום" }),
  ).toHaveAttribute("aria-current", "step");
  await editor.getByRole("checkbox", { name: "עריכת פעולה מודרכת" }).uncheck();
  await expect(
    editor.getByRole("button", { name: "חישוב אומדן", exact: true }),
  ).toBeVisible();
  await expect(editor.getByRole("status")).toContainText("5.04 MJ · 1.4 ");
});

test("a notice links to a record only on an exact match and skips hidden tabs", async ({
  page,
}) => {
  await founder(page);
  const at = "2026-12-20T10:00:00.123456+00:00";
  const nearby = "2026-12-20T10:00:00.123457+00:00";
  await page.route("**/rpc/read_config", (r) =>
    r.fulfill({
      json: {
        public: {
          navigation: {
            home: "spiral",
            layout: "spiral",
            scale: 1,
            tabs: ["spiral", "governance", "account", "wallet"].map((id) => ({
              id,
              icon: "x",
              label: { en: id, he: id },
              visible: id !== "wallet",
            })),
          },
        },
      },
    }),
  );
  const notice = (id: string, kind: string, created_at: string) => ({
    id,
    kind,
    created_at,
    read_at: at,
  });
  await page.route("**/rest/v1/notifications?*", (r) =>
    r.fulfill({
      json: [
        notice("exact", "voting", at),
        notice("near", "published", nearby),
        notice("hidden", "transfer", at),
        notice("plain", "active", at),
      ],
    }),
  );
  await page.route("**/rest/v1/proposals?*", (r) =>
    r.fulfill({
      json: [
        {
          id: "p1",
          title: "Shade cloth",
          category: "Garden",
          state: "published",
          author: "owner",
          published_at: at,
          opened_at: at,
          voting_policies: { version: 1, model: "linear" },
        },
      ],
    }),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("reports-change")));
  await page.reload();
  await page.locator("button[data-tab=account]").click();
  await page.locator(".logo-button").click();
  const rows = page.locator(".notice");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0).getByRole("button")).toHaveText("Shade cloth");
  // One microsecond apart is a different event, so only the section is offered.
  await expect(rows.nth(1).getByRole("button")).toHaveText("Governance");
  await expect(rows.nth(2).getByRole("button")).toHaveCount(0);
  await expect(rows.nth(3).getByRole("button")).toHaveCount(0);
  await rows.nth(0).getByRole("button").click();
  await expect(page.locator("#proposal-p1")).toBeInViewport();
});

test("a member without codes asks the Founder and finishes in the same browser", async ({
  page,
}) => {
  const sent: any[] = [];
  let approved = false;
  await page.route("**/functions/v1/recover", (r) => {
    const body = r.request().postDataJSON();
    sent.push(body);
    if (body.step === "request")
      return r.fulfill({ json: { result: "ABCD2345" } });
    return approved
      ? r.fulfill({ json: { result: "password_changed" } })
      : r.fulfill({ status: 400, json: { result: "recovery_waiting" } });
  });
  await page.goto("/");
  await page.getByText("English").click();
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Recover password" }).click();
  await page.getByRole("button", { name: "I have no recovery code" }).click();
  await page.getByPlaceholder("Username").fill("Dana");
  await page.getByRole("button", { name: "Get a request code" }).click();
  await expect(page.getByText("ABCD-2345")).toBeVisible();
  expect(sent[0].key).toMatch(/^[a-f0-9]{64}$/);
  // Closing the page keeps the request, and the key is never shown.
  await page.reload();
  await expect(page.getByText("ABCD-2345")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(sent[0].key);
  await page.getByPlaceholder("Password (").fill("new-example-password");
  const save = page.getByRole("button", { name: "Save new password" });
  const confirm = page.getByPlaceholder("Confirm password");
  await confirm.fill("new-example-passwrod");
  await save.click();
  await expect(page.getByRole("status")).toContainText("do not match");
  expect(sent).toHaveLength(1);
  await confirm.fill("new-example-password");
  await save.click();
  await expect(page.getByRole("status")).toContainText("not approved yet");
  approved = true;
  await save.click();
  await expect(page.getByPlaceholder("Username")).toHaveValue("dana");
  expect(sent[2]).toMatchObject({ step: "finish", key: sent[0].key });
  expect(
    await page.evaluate(() => Object.keys(localStorage).join()),
  ).not.toContain("recovery");
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
});

test("the reminder leads to the codes and ends once they exist", async ({
  page,
}) => {
  await founder(page);
  let has = false;
  await page.route("**/rpc/has_recovery_codes", (r) =>
    r.fulfill({ json: has }),
  );
  await page.route("**/rpc/new_recovery_codes", (r) => {
    has = true;
    return r.fulfill({ json: ["synthetic-recovery-fixture"] });
  });
  const reminder = page.locator(".codes-reminder");
  await page.reload();
  await expect(reminder).toBeVisible();
  await reminder.getByRole("button", { name: "Later" }).click();
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await reminder.getByRole("button", { name: "Go to recovery codes" }).click();
  await page.getByRole("button", { name: /Create recovery codes/ }).click();
  await expect(page.getByText("synthetic-recovery-fixture")).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test("the Founder checks a typed code and must say how the member was identified", async ({
  page,
}) => {
  await founder(page, "members");
  let approved = false;
  await page.route("**/rpc/read_recovery", (r) =>
    r.fulfill({
      json:
        r.request().postDataJSON().request_code === "ABCD-2345"
          ? {
              username: "dana",
              display_name: "Dana Cohen",
              created_at: "2026-12-27T10:00:00Z",
              approved,
            }
          : null,
    }),
  );
  await page.route("**/rpc/approve_recovery", (r) => {
    expect(r.request().postDataJSON()).toMatchObject({
      request_code: "ABCD-2345",
      why: "Phone call",
    });
    approved = true;
    return r.fulfill({ json: null });
  });
  const box = page.locator(".founder-recovery");
  await box.getByLabel("Request code").fill("WRONG");
  await box.getByRole("button", { name: "Check request" }).click();
  await expect(box.getByRole("status")).toContainText("no active request");
  await box.getByLabel("Request code").fill("ABCD-2345");
  await box.getByRole("button", { name: "Check request" }).click();
  await expect(box).toContainText("Dana Cohen");
  const approve = box.getByRole("button", { name: "Approve a new password" });
  await expect(approve).toBeDisabled();
  await box.getByLabel("How did you identify").fill("Phone call");
  await approve.click();
  await expect(box.getByRole("status")).toContainText("two hours");
  await expect(approve).toHaveCount(0);
});

test("a recovery code is not sent until both passwords match", async ({
  page,
}) => {
  const sent: any[] = [];
  await page.route("**/functions/v1/recover", (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({ json: { result: "password_changed" } });
  });
  await page.goto("/");
  await page.getByText("English").click();
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Recover password" }).click();
  await page.getByPlaceholder("Username").fill("dana");
  await page.getByPlaceholder("Password (").fill("new-example-password");
  await page.getByPlaceholder("Code", { exact: true }).fill("fixture-code");
  const submit = page.getByRole("button", { name: "Submit" });
  await submit.click();
  await expect(page.getByRole("status")).toContainText("do not match");
  expect(sent).toHaveLength(0);
  await page.getByPlaceholder("Confirm password").fill("new-example-password");
  await submit.click();
  await expect(page.getByRole("status")).toContainText("Done");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ code: "fixture-code", username: "dana" });
});

test("the logo shows new notices without a reload and opens them with the way out", async ({
  page,
}) => {
  await page.clock.install();
  await founder(page);
  const notices = [
    {
      id: "n1",
      kind: "forumReply",
      read_at: null as string | null,
      created_at: "2026-12-28T08:40:44Z",
    },
  ];
  let shown = 0;
  let broken = false;
  await page.route("**/rest/v1/notifications**", (r) =>
    broken
      ? r.fulfill({ status: 500, json: {} })
      : r.fulfill({ json: notices.slice(0, shown) }),
  );
  await page.reload();
  const logo = page.locator(".logo-button");
  await expect(logo).toHaveAccessibleName(/Unread notices: 0$/);
  await expect(logo.locator(".unread-count")).toHaveCount(0);
  shown = 1;
  await page.clock.runFor(61000);
  await expect(logo).toHaveAccessibleName(/Unread notices: 1$/);
  broken = true;
  await page.clock.runFor(61000);
  await expect(logo).toHaveAccessibleName(/Unread notices: 1$/);
  broken = false;
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  await logo.click();
  await page.clock.runFor(200);
  const panel = page.locator(".logo-panel");
  const out = panel.getByRole("button", { name: "Log out" });
  await expect(out).toBeInViewport({ ratio: 1 });
  // A long list scrolls by itself and leaves the way out in view.
  await page.locator(".notices").evaluate((list) => {
    list.style.paddingBottom = "2000px";
  });
  await expect(out).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByText("New reply in your discussion"),
  ).toBeInViewport();
  // Returning to the page refreshes at once.
  notices[0].read_at = "2026-12-28T09:00:00Z";
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(logo).toHaveAccessibleName(/Unread notices: 0$/);
  // Escape and a press elsewhere close it, and the tab stays as it was.
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(logo).toBeFocused();
  await logo.click();
  await expect(panel).toBeVisible();
  // The logo stays in view under the pointer.
  await expect(logo).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator(".app-menu [aria-current]")).toHaveText("Wallet");
  // Help, language and appearance have their own controls and no reset button.
  await expect(page.locator(".preferences > *")).toHaveCount(3);
});

/** Answers like PostgREST: filters by id, then order, range and the exact count. */
async function queue(page: Page, table: string, all: any[]) {
  await page.route(`**/rest/v1/${table}?*`, (route) => {
    const query = new URL(route.request().url()).searchParams;
    let rows = all;
    const older = query.getAll("or").join().match(/submitted_at\.(lt|gt)\."([^"]+)"/);
    if (query.has("id")) rows = rows.filter((r) => "eq." + r.id === query.get("id"));
    if (
      query.get("share_members") === "eq.true" ||
      query.getAll("or").join().includes("share_members")
    )
      rows = rows.filter((r) => r.share_members);
    if (older)
      rows = rows.filter((r) =>
        older[1] === "lt" ? r.submitted_at < older[2] : r.submitted_at > older[2],
      );
    if (query.get("order")?.startsWith("submitted_at.desc"))
      rows = [...rows].reverse();
    const from = Number(query.get("offset") ?? 0);
    const part = rows.slice(from, from + Number(query.get("limit") ?? 1000));
    return route.fulfill({
      json: part,
      headers: {
        "content-range": `${part.length ? `${from}-${from + part.length - 1}` : "*"}/${rows.length}`,
        "access-control-expose-headers": "content-range",
      },
    });
  });
}

test("Founder counts cover more than 20 waiting records and each one opens", async ({
  page,
}) => {
  const at = (i: number) => new Date(Date.UTC(2026, 10, i)).toISOString();
  const id = (n: number, i: number) =>
    `${n}0000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
  const rows = (n: number, count: number, row: (i: number) => object) =>
    Array.from({ length: count }, (_, i) => ({
      id: id(n, i + 1),
      submitted_at: at(i + 1),
      ...row(i + 1),
    }));
  const definition = {
    name: { en: "Drying", he: "ייבוש" },
    fields: [],
    formula: 1,
    rate: 1000,
    cap: 20000,
    assumptions: "",
  };
  const discoveries = rows(2, 45, (i) => ({
    description: "Discovery " + i,
    photo_key: id(3, i),
    details: {},
    proof: "proof",
    share_members: true,
    share_guests: false,
    memberships: { profiles: { display_name: "Dana" } },
    energy_assessments: [
      { assessment_answers: { answer: "Answer " + i, created_at: at(i) } },
    ],
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await founder(page);
  await queue(
    page,
    "reports",
    rows(1, 60, (i) => ({
      description: "Report " + i,
      status: "pending",
      version: 1,
      inputs: {},
      share_members: i % 2 === 0,
      estimate: { joules: "19440000", points: "19440.000" },
      profiles: { display_name: "Dana" },
      action_versions: { definition },
    })),
  );
  await queue(page, "discoveries", discoveries);
  await page.reload();
  const card = (key: string) => page.locator(`[data-queue="${key}"]`);
  for (const [key, count] of [
    ["pendingReports", "60"],
    ["pendingPhotos", "75"],
    ["pendingEnergy", "45"],
    ["clarificationReplies", "45"],
  ])
    await expect(card(key).locator("h4 b")).toHaveText(count);

  // The oldest report is on the last page of the review list, newest first.
  await card("pendingReports").getByRole("link", { name: "Report 1" }).click();
  const report = page.locator("#report-" + id(1, 1));
  await expect(report).toBeInViewport();
  await expect(report).toContainText("19.44 MJ · 5.4 kWh");
  await expect(page.locator("#founder-overview")).toBeHidden();
  await expect(page.locator(".report-queue > .row")).toContainText("49–60 / 60");
  // The browser's back button and the link both return to the overview.
  await page.goBack();
  await expect(card("pendingReports")).toBeVisible();

  // Later records are added on request and open on their own page.
  const energy = card("pendingEnergy");
  await energy.getByRole("button", { name: "Show more" }).click();
  await energy.getByRole("link", { name: "Discovery 22", exact: true }).click();
  const item = page.locator("#energy-" + id(2, 22));
  await expect(item).toBeInViewport();
  await expect(page.locator(".energyReview > .row")).toContainText("21–30 / 45");
  await page.locator(".to-overview:visible").click();
  await expect(energy).toBeInViewport();

  const photos = card("pendingPhotos");
  await photos.getByRole("button", { name: "Show more" }).click();
  await photos.getByRole("link", { name: "Discovery 14", exact: true }).click();
  await expect(page.locator("#photo-" + id(2, 14))).toBeInViewport();
  await page.locator(".discoveryQueue > .row button").click();
  await expect(page.locator(".discoveryQueue > .row")).toContainText(
    "21–40 / 45",
  );
});

test("a failed queue shows no count and keeps the others", async ({ page }) => {
  await founder(page);
  await page.route("**/rest/v1/proposals?*", (r) =>
    r.fulfill({ status: 500, json: {} }),
  );
  await page.reload();
  const card = (key: string) =>
    page.locator(`[data-queue="${key}"] h4 b`);
  await expect(card("pendingProposals")).toHaveText("–");
  await expect(card("pendingReports")).toHaveText("0");
  await expect(page.locator(".operations [role=alert]")).toBeVisible();
});

test("Founder sections keep unsaved edits and work from the keyboard", async ({
  page,
}) => {
  await founder(page, "content");
  const name = page.locator(".studio").getByLabel("Application name");
  await name.fill("Unsaved");
  const review = page.locator('.founder-jump a[href="#founder-review"]');
  await review.focus();
  await page.keyboard.press("Enter");
  await expect(review).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".report-queue")).toBeVisible();
  await expect(name).toBeHidden();
  await section(page, "content");
  await expect(name).toHaveValue("Unsaved");
});

test("an unusable photo is explained as soon as it is chosen", async ({
  page,
}) => {
  await founder(page);
  await page.route("**/rest/v1/discovery_policies?*", (r) =>
    r.fulfill({ json: [{ version: 1, enabled: true, daily_limit: 5 }] }),
  );
  await page.reload();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  const form = page.locator(".report-secondary .discoveries");
  await form.locator(":scope > summary").click();
  await form.locator("textarea").fill("Laundry");
  const file = form.locator("input[type=file]");
  const send = form.getByRole("button", { name: "Submit for review" });
  await file.setInputFiles({
    name: "IMG_1.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("x"),
  });
  await expect(form.getByRole("alert")).toContainText("JPEG, PNG or WebP");
  await expect(file).toHaveValue("");
  await expect(send).toBeDisabled();
  await file.setInputFiles({
    name: "a.png",
    mimeType: "image/png",
    buffer: Buffer.from("x"),
  });
  await expect(form.getByRole("alert")).toHaveCount(0);
  await expect(send).toBeEnabled();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("a photo is taken or chosen, each with its own button", async ({
    page,
  }) => {
    await founder(page);
    await page.locator("[data-tab=report]").click();
    const form = page.locator(".quick-report");
    const file = form.locator("input[type=file]");
    for (const [name, capture] of [
      ["Take a photo", "environment"],
      ["Choose a photo", null],
    ] as const) {
      const opened = page.waitForEvent("filechooser");
      await form.getByRole("button", { name, exact: true }).click();
      await opened;
      expect(await file.getAttribute("capture")).toBe(capture);
    }
    if (process.env.SHOTS)
      await form.screenshot({ path: process.env.SHOTS + "/camera.png" });
  });
});

test("a member changes the password and other devices are signed out", async ({
  page,
}) => {
  await founder(page);
  await page.addInitScript(() => {
    const key = "sb-127-auth-token";
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.user.email = "dana@users.jawl.invalid";
    saved.user.app_metadata = { provider: "email" };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  const calls: string[] = [];
  let right = false;
  await page.route("**/auth/v1/token?grant_type=password", (r) => {
    const body = r.request().postDataJSON();
    calls.push("check " + body.password);
    expect(body.gotrue_meta_security.captcha_token).toBe("good");
    return right
      ? r.fulfill({
          json: {
            access_token: "e30.eyJhYWwiOiJhYWwxIn0.e30",
            refresh_token: "probe",
            token_type: "bearer",
            expires_in: 3600,
            user: { id: "owner" },
          },
        })
      : r.fulfill({
          status: 400,
          json: { error_code: "invalid_credentials", msg: "Invalid" },
        });
  });
  await page.route("**/auth/v1/user", (r) => {
    if (r.request().method() === "PUT")
      calls.push("change " + r.request().postDataJSON().password);
    return r.fulfill({
      json: {
        id: "owner",
        email: "dana@users.jawl.invalid",
        app_metadata: { provider: "email" },
        factors: [],
      },
    });
  });
  await page.route("**/auth/v1/logout**", (r) => {
    calls.push(new URL(r.request().url()).searchParams.get("scope")!);
    return r.fulfill({ status: 204 });
  });
  await page.route("https://challenges.cloudflare.com/**", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: "window.turnstile={render:(_,o)=>{setTimeout(()=>o.callback('good'));return 'w'},remove(){}}",
    }),
  );
  await page.reload();
  await page.locator('button[data-tab="account"]').click();
  await page.locator(".account-settings > summary").click();
  await page.getByRole("button", { name: "Change password" }).click();
  const save = page.getByRole("button", { name: "Save new password" });
  const now = page.getByLabel("Current password");
  const next = page.getByLabel("New password (10+ characters)");
  const again = page.getByLabel("Confirm password");
  await now.fill("old-example-password");
  await next.fill("new-example-password");
  await again.fill("new-example-passwrod");
  await save.click();
  await expect(page.getByText("Passwords do not match")).toBeVisible();
  expect(calls).toEqual([]);
  await again.fill("new-example-password");
  await save.click();
  await expect(page.getByText("The current password is wrong")).toBeVisible();
  // A wrong password never reaches the change itself.
  expect(calls).toEqual(["check old-example-password"]);
  right = true;
  await save.click();
  await expect(page.getByText("Password changed. Other devices")).toBeVisible();
  expect(calls.slice(1)).toEqual([
    "check old-example-password",
    "local",
    "change new-example-password",
    "others",
  ]);
  await expect(now).toHaveCount(0);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
});

test("an account opened in advance needs a new password before joining", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({
        access_token: "fixture",
        refresh_token: "fixture",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: {
          id: "fixture",
          email: "guest_1@users.jawl.invalid",
          user_metadata: { first_password: true },
        },
      }),
    ),
  );
  const calls: any[] = [];
  await page.route("**/rest/v1/**", (r) => {
    const name = new URL(r.request().url()).pathname.split("/").pop();
    if (name === "read_config") return r.fulfill({ json: { version: 3 } });
    if (name === "complete_registration") {
      calls.push(r.request().postDataJSON());
      return r.fulfill({ json: "pending" });
    }
    return r.fulfill({ json: name === "me" ? null : [] });
  });
  await page.route("**/rest/v1/memberships**", (r) =>
    r.fulfill({ json: null }),
  );
  await page.route("**/auth/v1/user", (r) => {
    calls.push(r.request().postDataJSON());
    return r.fulfill({
      json: { id: "fixture", email: "guest_1@users.jawl.invalid" },
    });
  });
  await page.goto("/");
  await page.getByText("English").click();
  await expect(page.getByText("opened for you with a first")).toBeVisible();
  const finish = page.getByRole("button", { name: "Finish registration" });
  await page.getByLabel("Display name").fill("Synthetic guest");
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await expect(finish).toBeDisabled();
  await page.getByLabel("Password (10+ characters)").fill("my-own-password");
  await page.getByLabel("Confirm password").fill("my-own-password");
  await finish.click();
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[0]).toMatchObject({
    password: "my-own-password",
    data: { first_password: null },
  });
  expect(calls[1]).toMatchObject({ uname: "guest_1", accepted: true });
});
