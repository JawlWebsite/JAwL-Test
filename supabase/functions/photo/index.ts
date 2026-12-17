import { readBody } from "../register/request.js";
import { createClient } from "npm:@supabase/supabase-js@2";
import { renderPhoto } from "./image.ts";

Deno.serve(async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN")!,
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const denied = () => new Response(null, { status: 404, headers });
  try {
    if (req.method !== "POST") return denied();
    const { key, large } = await readBody(req);
    if (typeof key !== "string" || !/^[0-9a-f-]{36}$/.test(key))
      return denied();
    const url = Deno.env.get("SUPABASE_URL")!;
    const token = req.headers.get("authorization");
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: token ? { Authorization: token } : {} },
    });
    const permitted = async () =>
      (await caller.rpc("visible_photo", { k: key })).data === true;
    if (!(await permitted())) return denied();
    // The privileged client never inherits the incoming bearer header.
    const server = createClient(
      url,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: path } = await server.rpc("photo_path", { k: key });
    if (!path) return denied();
    const { data } = await server.storage.from("jawl-proof").download(path);
    if (!data || data.size > 5242880) return denied();
    const bytes = renderPhoto(
      new Uint8Array(await data.arrayBuffer()),
      large === true ? 1280 : 240,
    );
    if (!(await permitted())) return denied();
    return new Response(bytes, {
      headers: { ...headers, "Content-Type": "application/octet-stream" },
    });
  } catch {
    return denied();
  }
});
