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
