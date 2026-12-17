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
