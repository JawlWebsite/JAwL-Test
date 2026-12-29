// Exercise the production bundle under a Pages-style subdirectory.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import assert from "node:assert/strict";

const server = createServer(async (req, res) => {
  const file =
    req.url.split("?")[0].replace(/^\/JAwL-Test\//, "") || "index.html";
  if (!/^(assets\/)?[a-zA-Z0-9_.-]+$/.test(file) || file.includes(".."))
    return res.writeHead(404).end();
  try {
    const body = await readFile("dist/" + file);
    res
      .writeHead(200, {
        "Content-Type": {
          ".js": "text/javascript",
          ".png": "image/png",
          ".css": "text/css",
          ".html": "text/html",
          ".webmanifest": "application/manifest+json",
          ".svg": "image/svg+xml",
        }[extname(file)],
      })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  const base = "http://127.0.0.1:" + server.address().port + "/JAwL-Test/";
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage();
  await page.route("**/*", (route) =>
    route.request().url().startsWith(base) ? route.continue() : route.abort(),
  );
  await page.goto(base);
  const result = await page.evaluate(async () => {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("worker timeout")), 10000),
      ),
    ]);
    const manifest = await (
      await fetch(document.querySelector("link[rel=manifest]").href)
    ).json();
    const keys = await caches.keys();
    const entries = await (await caches.open(keys[0])).keys();
    return {
      scope: registration.scope,
      display: manifest.display,
      icons: manifest.icons.length,
      files: entries.map((x) => x.url).sort(),
    };
  });
  assert.deepEqual(result, {
    scope: base,
    display: "standalone",
    icons: 3,
    files: [base + "jawl-192.png", base + "jawl-512.png"],
  });
  // Every logo file must load from the subdirectory too.
  const broken = await page.evaluate(async () => {
    const manifest = document.querySelector("link[rel=manifest]").href;
    const { icons } = await (await fetch(manifest)).json();
    const files = ["jawl.svg", "jawl-small.svg", ...icons.map((x) => x.src)];
    const loaded = await Promise.all(
      files.map(async (src) => {
        const image = new Image();
        image.src = new URL(src, manifest).href;
        return image.decode().then(
          () => true,
          () => false,
        );
      }),
    );
    return files.filter((_, i) => !loaded[i]);
  });
  assert.deepEqual(broken, []);
  console.log(
    "PASS production service worker scope, manifest and icon-only cache",
  );
} finally {
  await browser?.close();
  server.close();
}
