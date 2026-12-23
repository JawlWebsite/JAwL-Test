import { readBody } from "../register/request.js";
import { renderPhoto } from "./image.ts";

type Access = {
  origin: string;
  visible: (key: string) => Promise<boolean>;
  // Called only after visibility passes, before the privileged download.
  allowed: () => Promise<boolean>;
  download: (key: string) => Promise<Blob | null>;
};

export async function photo(req: Request, access: Access) {
  const headers = {
    "Access-Control-Allow-Origin": access.origin,
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const denied = () => new Response(null, { status: 404, headers });
  try {
    if (req.method !== "POST") return denied();
    const input = await readBody(req);
    if (!input || Object.keys(input).some((k) => k !== "key" && k !== "large"))
      return denied();
    const { key, large } = input;
    if (
      typeof key !== "string" ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key) ||
      (large !== undefined && typeof large !== "boolean")
    )
      return denied();
    if (!(await access.visible(key))) return denied();
    if (!(await access.allowed()))
      return new Response(null, { status: 429, headers });
    const data = await access.download(key);
    if (!data || data.size > 5242880) return denied();
    const bytes = renderPhoto(
      new Uint8Array(await data.arrayBuffer()),
      large === true ? 1280 : 240,
    );
    // A member can withdraw consent while a service download is in flight.
    if (!(await access.visible(key))) return denied();
    return new Response(bytes, {
      headers: { ...headers, "Content-Type": "application/octet-stream" },
    });
  } catch {
    return denied();
  }
}
