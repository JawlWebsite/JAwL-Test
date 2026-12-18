import jpeg from "npm:jpeg-js@0.4.4";
import { renderPhoto } from "../supabase/functions/photo/image.ts";
Deno.test("thumbnail removes metadata and bounds dimensions", () => {
  const data = new Uint8Array(300 * 150 * 4).fill(255);
  const input = jpeg.encode(
    { width: 300, height: 150, data, comments: ["sensitive"] },
    85,
  ).data;
  const result = jpeg.decode(renderPhoto(input, 240), { useTArray: true });
  if (
    result.width !== 240 ||
    result.height !== 120 ||
    result.comments?.length ||
    ("exifBuffer" in result && result.exifBuffer)
  )
    throw Error("unsafe image");
});
Deno.test("malformed data is rejected", () => {
  try {
    renderPhoto(new Uint8Array([1, 2, 3]), 240);
  } catch {
    return;
  }
  throw Error("unexpected image");
});

import { photo } from "../supabase/functions/photo/handler.ts";
const key = "40000000-0000-0000-0000-000000000001";
const origin = "https://example.invalid";
const post = (body: unknown) =>
  new Request(origin, { method: "POST", body: JSON.stringify(body) });
const jpegBlob = () =>
  new Blob([
    new Uint8Array(
      jpeg.encode(
        { width: 4, height: 4, data: new Uint8Array(64).fill(255) },
        85,
      ).data,
    ),
  ]);
Deno.test(
  "photo denies access before download and rejects invalid request shapes",
  async () => {
    let reads = 0,
      checks = 0;
    for (const body of [
      { key, large: "true" },
      { key, path: "unexpected" },
      { key: "-".repeat(36) },
      { key },
    ]) {
      const response = await photo(post(body), {
        origin,
        visible: async () => {
          checks++;
          return false;
        },
        download: async () => {
          reads++;
          return null;
        },
      });
      if (response.status !== 404 || (await response.text()) !== "")
        throw Error("unsafe denial");
    }
    if (reads || checks !== 1) throw Error("unexpected service operation");
  },
);
Deno.test(
  "photo withholds processed bytes on mid-download withdrawal",
  async () => {
    let checks = 0;
    const response = await photo(post({ key }), {
      origin,
      visible: async () => ++checks === 1,
      download: async () => jpegBlob(),
    });
    if (
      checks !== 2 ||
      response.status !== 404 ||
      (await response.arrayBuffer()).byteLength
    )
      throw Error("withdrawn image");
  },
);
Deno.test(
  "allowed photo response is private, uncached and scoped to the configured origin",
  async () => {
    const access = {
      origin,
      visible: async (k: string) => k === key,
      download: async () => jpegBlob(),
    };
    const preflight = await photo(
      new Request(origin, { method: "OPTIONS" }),
      access,
    );
    if (
      preflight.headers.get("access-control-allow-methods") !== "POST, OPTIONS"
    )
      throw Error("preflight");
    const response = await photo(post({ key, large: true }), access);
    if (
      response.status !== 200 ||
      response.headers.get("access-control-allow-origin") !== origin ||
      response.headers.get("cache-control") !== "private, no-store" ||
      !(await response.arrayBuffer()).byteLength
    )
      throw Error("delivery");
  },
);
