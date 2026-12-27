// Draws the JAwL coin and writes every logo file in public/.
// To refine the logo, change the points or colours here and run:
//   node ops/logo.mjs
// Then raise the cache version in public/sw.js if the PNG icons changed.
import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const centre = [1137, 677];
const colour = {
  light: "#fff0c4",
  gold: "#f0c56e",
  shade: "#b9853a",
  ink: "#4a2f0c",
  glint: "#fff8e2",
  background: "#111e19",
};
// Bezier control points on a 1200-unit drawing. J and L nearly mirror each
// other, so the mark reads almost the same upside down.
const J = [
  [1012, 400], [1024, 500], [1030, 610], [1016, 690], [1003, 762],
  [970, 776], [925, 768], [860, 757], [805, 722], [764, 664],
];
const L = [
  [1279, 575], [1290, 668], [1330, 704], [1392, 700], [1462, 695],
  [1532, 672], [1582, 618],
];
const upright = [[1257, 928], [1275, 780], [1275, 560], [1292, 366]];

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const polar = (degrees, radius) => [
  centre[0] + radius * Math.cos((degrees * Math.PI) / 180),
  centre[1] + radius * Math.sin((degrees * Math.PI) / 180),
];

function curve(points, steps = 16) {
  const out = [];
  for (let k = 0; k + 3 < points.length; k += 3)
    for (let i = k ? 1 : 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const weights = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
      out.push(
        [0, 1].map((axis) =>
          weights.reduce((sum, w, n) => sum + w * points[k + n][axis], 0),
        ),
      );
    }
  return out;
}

/** A stroke whose width runs from start through middle to end. */
function stroke(points, start, end, middle = (start + end) / 2) {
  const along = [0];
  for (let i = 1; i < points.length; i++)
    along.push(along[i - 1] + distance(points[i - 1], points[i]));
  const sides = [[], []];
  points.forEach(([x, y], i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    const t = along[i] / along.at(-1);
    const width =
      t < 0.5
        ? start + (middle - start) * 2 * t
        : middle + (end - middle) * (2 * t - 1);
    const nx = (((a[1] - b[1]) / distance(a, b)) * width) / 2;
    const ny = (((b[0] - a[0]) / distance(a, b)) * width) / 2;
    sides[0].push([x + nx, y + ny]);
    sides[1].unshift([x - nx, y - ny]);
  });
  const path = sides.flat().map((p) => p.map(Math.round).join(" "));
  return `<path d="M${path.join(" ")}Z"/>${dot(points[0], start / 2)}${dot(points.at(-1), end / 2)}`;
}
const dot = ([x, y], r) =>
  `<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="${r}"/>`;
const arc = (from, to, w) =>
  stroke(
    Array.from({ length: 25 }, (_, i) => polar(from + ((to - from) * i) / 24, 500)),
    18 * w,
    18 * w,
    28 * w,
  );

/** small: no ridges and heavier lines, for browser tabs and app icons. */
function coin({ small = false } = {}) {
  const w = small ? 1.45 : 1;
  const mark = [
    stroke(curve(J), 34 * w, 17 * w, 26 * w),
    stroke([[1012, 400], [1155, 1012]], 31 * w, 38 * w),
    stroke([[1155, 1012], [1187, 706]], 38 * w, 33 * w),
    stroke([[1187, 706], [1257, 928]], 33 * w, 38 * w),
    stroke(curve(upright), 38 * w, 34 * w),
    stroke(curve(L), 30 * w, 17 * w),
    stroke([[1026, 688], [1072, 692]], 17 * w, 17 * w),
    arc(-88, -14, w),
    arc(6, 68, w),
    arc(92, 166, w),
    arc(186, 248, w),
    dot(polar(-102, 500), 27 * w),
    dot(polar(78, 500), 27 * w),
  ].join("");
  const ridges = Array.from({ length: 96 }, (_, i) =>
    [598, 566].map((r) => polar((i * 360) / 96, r).map(Math.round).join(" ")),
  );
  const circle = (r, fill) =>
    `<circle cx="${centre[0]}" cy="${centre[1]}" r="${r}" ${fill}/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="537 77 1200 1200"><defs>` +
    `<linearGradient id="face" x2="1" y2="1"><stop stop-color="${colour.light}"/><stop offset=".55" stop-color="${colour.gold}"/><stop offset="1" stop-color="${colour.shade}"/></linearGradient>` +
    `<linearGradient id="rim" x1="1" y1="1" x2="0" y2="0"><stop stop-color="${colour.light}"/><stop offset="1" stop-color="${colour.shade}"/></linearGradient>` +
    `<g id="mark">${mark}</g></defs>` +
    circle(600, `fill="url(#rim)"`) +
    (small
      ? ""
      : `<path stroke="${colour.ink}" stroke-opacity=".45" stroke-width="9" d="${ridges.map(([a, b]) => `M${a}L${b}`).join("")}"/>`) +
    circle(560, `fill="${colour.ink}" fill-opacity=".35"`) +
    circle(553, `fill="url(#face)"`) +
    `<g transform="translate(${centre[0] * 0.04} ${centre[1] * 0.04}) scale(.96)">` +
    `<use href="#mark" x="5" y="6" fill="${colour.glint}"/><use href="#mark" fill="${colour.ink}"/></g></svg>\n`
  );
}

const small = coin({ small: true });
await writeFile("public/jawl.svg", coin());
await writeFile("public/jawl-small.svg", small);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
// Phones crop the "full" icon to their own shape, so the coin keeps a margin.
for (const [name, size, share] of [
  ["jawl-192.png", 192, 1],
  ["jawl-512.png", 512, 1],
  ["jawl-full-512.png", 512, 0.78],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const full = share < 1;
  await page.setContent(
    `<style>body{margin:0;height:100vh;display:grid;place-items:center;background:${full ? colour.background : "transparent"}}svg{width:${share * 100}%;display:block}</style>${small}`,
  );
  await page.screenshot({ path: "public/" + name, omitBackground: !full });
  await page.close();
}
await browser.close();
