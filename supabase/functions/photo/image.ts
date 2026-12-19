import jpeg from "npm:jpeg-js@0.4.4";

// Always re-encode pixels only. Never return metadata, comments or original bytes.
export function renderPhoto(input: Uint8Array, size: 240 | 1280) {
  if (input.byteLength > 5242880) throw Error("size");
  const decoded = jpeg.decode(input, {
    useTArray: true,
    maxResolutionInMP: 4,
    maxMemoryUsageInMB: 96,
    tolerantDecoding: false,
  });
  const ratio = Math.min(1, size / Math.max(decoded.width, decoded.height));
  const width = Math.max(1, Math.round(decoded.width * ratio));
  const height = Math.max(1, Math.round(decoded.height * ratio));
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const offset =
        4 * (Math.floor(y / ratio) * decoded.width + Math.floor(x / ratio));
      data.set(decoded.data.subarray(offset, offset + 4), 4 * (y * width + x));
    }
  return Uint8Array.from(jpeg.encode({ width, height, data }, 82).data);
}

// Internal only. Bind dimensions and decoded pixels, ignoring JPEG comments and EXIF.
// Never expose fingerprints through the photo or submission API.
export async function proofFingerprint(input: Uint8Array) {
  if (
    input.length > 5242880 ||
    input.length < 4 ||
    input[0] !== 255 ||
    input[1] !== 216 ||
    input.at(-2) !== 255 ||
    input.at(-1) !== 217
  )
    throw Error("JPEG required");
  const { width, height, data } = jpeg.decode(input, {
    useTArray: true,
    maxResolutionInMP: 4,
    maxMemoryUsageInMB: 96,
    tolerantDecoding: false,
  });
  if (
    !width ||
    !height ||
    width > 1800 ||
    height > 1800 ||
    data.length !== width * height * 4
  )
    throw Error("dimensions");
  const canonical = new Uint8Array(8 + data.length);
  const header = new DataView(canonical.buffer);
  header.setUint32(0, width);
  header.setUint32(4, height);
  canonical.set(data, 8);
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", canonical),
  );
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}
