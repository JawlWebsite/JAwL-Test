import { COMMUNITY } from "../_shared/community.js";
import { readBody } from "../register/request.js";
import { proofFingerprint } from "../photo/image.ts";

type Ticket = { path: string; object_id: string; revision: string | null };
type Access = {
  origin: string;
  ticket: (id: string) => Promise<Ticket | { checked: true } | null>;
  download: (path: string) => Promise<Blob | null>;
  record: (ticket: Ticket, digest: string) => Promise<boolean>;
};

export async function verifyProof(req: Request, access: Access) {
  const headers = {
    "Access-Control-Allow-Origin": access.origin,
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "private, no-store",
  };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const deny = () =>
    Response.json({ verified: false }, { status: 400, headers });
  try {
    if (
      req.method !== "POST" ||
      !req.headers.get("Authorization")?.startsWith("Bearer ")
    )
      return deny();
    const input = await readBody(req);
    if (
      !input ||
      Object.keys(input).length !== 1 ||
      typeof input.request_id !== "string" ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.request_id)
    )
      return deny();
    const ticket = await access.ticket(input.request_id);
    if (!ticket) return deny();
    if ("checked" in ticket) {
      if (ticket.checked !== true) return deny();
    } else {
      if (ticket.path !== COMMUNITY + "/" + input.request_id + ".jpg")
        return deny();
      const photo = await access.download(ticket.path);
      if (!photo || photo.size > 5242880) return deny();
      const digest = await proofFingerprint(
        new Uint8Array(await photo.arrayBuffer()),
      );
      if (!(await access.record(ticket, digest))) return deny();
    }
    return Response.json({ verified: true }, { headers });
  } catch {
    return deny();
  }
}
