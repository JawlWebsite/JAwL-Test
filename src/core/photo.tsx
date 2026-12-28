import { useEffect, useState } from "react";
import { C, must, sb } from "../api";

const bucket = "jawl-proof";

/** Whether a file can be used at all, before it is decoded. */
export const acceptsPhoto = (file: File) =>
  file.size <= 12000000 &&
  ["image/jpeg", "image/png", "image/webp"].includes(file.type);

/** Decode the picture and draw it again, no larger than `side` pixels. */
export async function redraw(
  file: File,
  side: number,
  type: "image/jpeg" | "image/png",
  limit: number,
) {
  if (!acceptsPhoto(file)) throw Error("photoInput");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw Error();
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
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
  } finally {
    bitmap.close();
  }
}

/** Upload once, then have the server check the picture. `stage` names the step for messages. */
export async function sendPhoto(
  file: File,
  id: string,
  uploaded: boolean,
  stage: (key: "photoDecode" | "photoUpload" | "photoVerify") => void,
) {
  if (!uploaded) {
    stage("photoDecode");
    const photo = await redraw(file, 1800, "image/jpeg", 5242880);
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
