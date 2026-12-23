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
      limits = 0,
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
        allowed: async () => {
          limits++;
          return true;
        },
        download: async () => {
          reads++;
          return null;
        },
      });
      if (response.status !== 404 || (await response.text()) !== "")
        throw Error("unsafe denial");
    }
    if (reads || limits || checks !== 1) throw Error("unexpected service operation");
  },
);
Deno.test(
  "photo withholds processed bytes on mid-download withdrawal",
  async () => {
    let checks = 0;
    const response = await photo(post({ key }), {
      origin,
      visible: async () => ++checks === 1,
      allowed: async () => true,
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
      allowed: async () => true,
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

Deno.test("a limited photo request stops before the download", async () => {
  let reads = 0;
  const response = await photo(post({ key }), {
    origin,
    visible: async () => true,
    allowed: async () => false,
    download: async () => {
      reads++;
      return jpegBlob();
    },
  });
  if (
    response.status !== 429 ||
    reads ||
    (await response.text()) !== "" ||
    !response.headers.get("cache-control")?.includes("no-store")
  )
    throw Error("limit");
});

import { photoLimit } from "../supabase/functions/photo/limit.js";
Deno.test("photo limits separate members, guests and proxied addresses", () => {
  const token = (claims: unknown) =>
    "Bearer e30." +
    btoa(JSON.stringify(claims)).replaceAll("=", "").replaceAll("+", "-")
      .replaceAll("/", "_") +
    ".signature";
  const secret = "s".repeat(32);
  const proxied = {
    "x-jawl-proxy-key": secret,
    "x-jawl-client-ip": "192.0.2.7",
  };
  for (
    const [headers, proxy, expected] of [
      [{}, undefined, "photo:guest"],
      [{ authorization: token({ role: "anon" }) }, undefined, "photo:guest"],
      [{ authorization: token({ sub: "x" }) }, undefined, "photo:guest"],
      [{ authorization: "Bearer publishable" }, undefined, "photo:guest"],
      [{ authorization: token({ sub: key }) }, secret, "photo:user:" + key],
      [proxied, secret, "photo:ip:192.0.2.7"],
      [proxied, undefined, "photo:guest"],
      [{ "x-forwarded-for": "192.0.2.7" }, secret, "photo:guest"],
    ] as [Record<string, string>, string | undefined, string][]
  ) {
    const limit = photoLimit(new Headers(headers), proxy);
    if (limit.k !== expected || limit.k.length > 128 || limit.secs !== 60)
      throw Error(limit.k + " instead of " + expected);
  }
});

import { proofFingerprint } from "../supabase/functions/photo/image.ts";
Deno.test(
  "proof identity ignores metadata but binds pixels and dimensions",
  async () => {
    const sample = (
      width: number,
      height: number,
      fill: number,
      note: string,
    ) =>
      jpeg.encode(
        {
          width,
          height,
          data: new Uint8Array(width * height * 4).fill(fill),
          comments: [note],
        },
        85,
      ).data;
    const first = await proofFingerprint(sample(30, 40, 255, "private"));
    if (
      !/^[a-f0-9]{64}$/.test(first) ||
      first !== (await proofFingerprint(sample(30, 40, 255, "different"))) ||
      first === (await proofFingerprint(sample(40, 30, 255, "private"))) ||
      first === (await proofFingerprint(sample(30, 40, 0, "private")))
    )
      throw Error("identity");
  },
);
Deno.test(
  "reject malformed, oversized, truncated and trailing proof content",
  async () => {
    const wide = jpeg.encode(
      { width: 1801, height: 1, data: new Uint8Array(1801 * 4) },
      85,
    ).data;
    const valid = new Uint8Array(await jpegBlob().arrayBuffer());
    for (const bad of [
      new Uint8Array([255, 216, 0, 255, 217]),
      wide,
      new Uint8Array(5242881),
      valid.slice(0, -1),
      new Uint8Array([...valid, 0]),
    ]) {
      let rejected = false;
      try {
        await proofFingerprint(bad);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error("invalid proof accepted");
    }
  },
);

import { verifyProof } from "../supabase/functions/verify-proof/handler.ts";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";
Deno.test(
  "proof processing binds the caller ticket and never discloses the digest",
  async () => {
    const path = COMMUNITY + "/" + key + ".jpg";
    const request = (extra = {}) =>
      new Request(origin, {
        method: "POST",
        headers: { Authorization: "Bearer fixture" },
        body: JSON.stringify({ request_id: key, ...extra }),
      });
    let reads = 0,
      records = 0;
    const deps = {
      origin,
      ticket: async () => ({ path, object_id: key, revision: "one" }),
      download: async () => {
        reads++;
        return jpegBlob();
      },
      record: async (_: unknown, digest: string) => {
        records++;
        return digest.length === 64;
      },
    };
    for (const res of [
      await verifyProof(request({ path }), deps),
      await verifyProof(request(), { ...deps, ticket: async () => null }),
      await verifyProof(request(), {
        ...deps,
        ticket: async () => ({ ...(await deps.ticket()), path: "other" }),
      }),
      await verifyProof(request(), {
        ...deps,
        download: async () => new Blob(["fake"]),
      }),
      await verifyProof(request(), { ...deps, record: async () => false }),
    ])
      if (res.status !== 400 || (await res.text()) !== '{"verified":false}')
        throw Error("unsafe failure");
    for (const res of [
      await verifyProof(request(), deps),
      await verifyProof(request(), {
        ...deps,
        ticket: async () => ({ checked: true as const }),
      }),
    ])
      if (
        !res.ok ||
        (await res.text()) !== '{"verified":true}' ||
        !res.headers.get("Cache-Control")?.includes("no-store")
      )
        throw Error("unsafe response");
    if (reads !== 2 || records !== 1) throw Error("access ordering");
  },
);
