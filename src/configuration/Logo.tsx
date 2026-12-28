import { useEffect, useState, type ReactNode } from "react";
import { C, must, sb } from "../api";
import { redraw } from "../core/photo";

const limit = 131072;

/** Save a small PNG copy of the picture. Guests see it only once it is published. */
export async function saveLogo(file: File): Promise<string> {
  for (const side of [256, 192, 128]) {
    const picture = await redraw(file, side, "image/png", limit).catch(
      (error) => {
        // A detailed picture may fit when it is smaller.
        if (side > 128 && error?.message === "photoTooLarge") return undefined;
        throw error;
      },
    );
    if (!picture) continue;
    const bytes = new Uint8Array(await picture.arrayBuffer());
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return must(
      sb.rpc("save_logo", { c: C, p: crypto.randomUUID(), png: btoa(text) }),
    );
  }
  throw Error("photoTooLarge");
}

export function OwnLogo({
  id,
  name,
  missing,
}: {
  id: string;
  name: string;
  missing: ReactNode;
}) {
  // Undefined while loading, so the coin does not flash before the picture.
  const [png, set] = useState<string | null>();
  useEffect(() => {
    let current = true;
    must(sb.rpc("read_logo", { c: C, p: id }))
      .then((value) => current && set(value || null))
      .catch(() => current && set(null));
    return () => {
      current = false;
    };
  }, [id]);
  if (png === null) return missing;
  return (
    <span className="own-logo">
      {png && (
        <img
          src={"data:image/png;base64," + png}
          alt={name}
          onError={() => set(null)}
        />
      )}
    </span>
  );
}
