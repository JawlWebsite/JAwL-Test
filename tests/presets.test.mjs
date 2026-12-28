import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Studio offers these lists and the server accepts them. They must stay equal.
test("Studio and the server know the same appearance presets", async () => {
  const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
  const sql = await read("supabase/migrations/0060_studio_options.sql");
  const server = JSON.parse(sql.match(/presets constant jsonb:='(\{.*?\})'/s)[1]);
  const client = await read("src/configuration/appearance.ts");
  const list = client.match(/options = (\{.*?\}) as const/s)[1];
  const { palette, ...rest } = Function("return " + list)();
  assert.deepEqual(palette.toSorted(), ["earth", "forest", "ocean"]); // checked in 0012
  assert.deepEqual(rest, server);
});
