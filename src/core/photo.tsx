import { useEffect, useState } from "react";
import { C, must, sb } from "../api";

const bucket = "jawl-proof";

/** Whether a file can be used at all, before it is decoded. */
export const acceptsPhoto = (file: File) =>
  file.size <= 12000000 &&
  ["image/jpeg", "image/png", "image/webp"].includes(file.type);

async function decode(file: File) {
  if (!acceptsPhoto(file)) throw Error("photoInput");
  return await createImageBitmap(file);
}

/** One canvas, no larger than `side` pixels, that holds the drawn picture. */
async function encode(
  width: number,
  height: number,
  side: number,
  type: "image/jpeg" | "image/png",
  limit: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const ratio = Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const context = canvas.getContext("2d");
  if (!context) throw Error();
  context.scale(canvas.width / width, canvas.height / height);
  draw(context);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size <= limit) resolve(blob);
        else reject(Error(blob ? "photoTooLarge" : "photoDecode"));
      },
      type,
      0.86,
    ),
  );
}

/** Decode the picture and draw it again, no larger than `side` pixels. */
export async function redraw(
  file: File,
  side: number,
  type: "image/jpeg" | "image/png",
  limit: number,
) {
  const bitmap = await decode(file);
  try {
    return await encode(
      bitmap.width,
      bitmap.height,
      side,
      type,
      limit,
      (context) => context.drawImage(bitmap, 0, 0),
    );
  } finally {
    bitmap.close();
  }
}

/** Two photos in one picture, numbered, because the order matters and a report
    holds one picture. Upright photos stand side by side, wide ones are stacked. */
async function join(files: [File, File], side: number, limit: number) {
  const bitmaps: ImageBitmap[] = [];
  try {
    for (const file of files) bitmaps.push(await decode(file));
    const shape = bitmaps.map((b) => b.width / b.height);
    const beside = shape[0] + shape[1] < 2;
    const gap = side / 90;
    // Along the shared edge both photos get the same length.
    const sizes = shape.map((s) =>
      beside ? [side * s, side] : [side, side / s],
    );
    const width = beside ? sizes[0][0] + gap + sizes[1][0] : side;
    const height = beside ? side : sizes[0][1] + gap + sizes[1][1];
    return await encode(width, height, side, "image/jpeg", limit, (context) => {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      // The number keeps its size whatever the scale of the whole picture.
      const badge = Math.max(width, height) / 22;
      let at = 0;
      bitmaps.forEach((bitmap, i) => {
        const [w, h] = sizes[i];
        const [x, y] = beside ? [at, 0] : [0, at];
        context.drawImage(bitmap, x, y, w, h);
        context.fillStyle = "#000";
        context.fillRect(x, y, badge, badge);
        context.fillStyle = "#fff";
        context.font = `bold ${badge * 0.75}px sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(i + 1), x + badge / 2, y + badge / 2);
        at += (beside ? w : h) + gap;
      });
    });
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }
}

/** Upload once, then have the server check the picture. `stage` names the step for messages. */
export async function sendPhoto(
  [first, second]: [File, File?],
  id: string,
  uploaded: boolean,
  stage: (key: "photoDecode" | "photoUpload" | "photoVerify") => void,
) {
  if (!uploaded) {
    stage("photoDecode");
    const photo = second
      ? await join([first, second], 1800, 5242880)
      : await redraw(first, 1800, "image/jpeg", 5242880);
    stage("photoUpload");
    await must(
      sb.storage.from(bucket).upload(C + "/" + id + ".jpg", photo, {
        contentType: "image/jpeg",
        cacheControl: "0",
        upsert: false,
      }),
    );
  }
  stage("photoVerify");
  const verification = await must(
    sb.functions.invoke("verify-proof", { body: { request_id: id } }),
  );
  if (verification?.verified !== true) throw Error("verification failed");
}

export function Thumb({ path, name }: { path: string; name: string }) {
  const [src, set] = useState("");
  const [failed, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let url = "";
    // The private Storage policy decides again on every load.
    must(
      sb.storage
        .from(bucket)
        .download(path, {}, { cache: "no-store", signal: controller.signal }),
    )
      .then((blob) => {
        if (controller.signal.aborted) return;
        if (blob.size > 5242880 || blob.type !== "image/jpeg") throw Error();
        url = URL.createObjectURL(blob);
        set(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);
  return src && !failed ? (
    <img src={src} alt={name} onError={() => fail(true)} />
  ) : (
    <span className="thumb-empty">{failed ? "–" : "…"}</span>
  );
}
