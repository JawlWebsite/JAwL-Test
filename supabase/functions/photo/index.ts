import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { login, publicKey, serverKey } from "../_shared/keys.ts";
import { photo } from "./handler.ts";
import { photoLimit } from "./limit.js";

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const token = login(req.headers.get("authorization"));
  return photo(req, {
    origin: Deno.env.get("ALLOWED_ORIGIN")!,
    async visible(key) {
      const caller = createClient(url, publicKey(), {
        global: { headers: token ? { Authorization: token } : {} },
      });
      return (await caller.rpc("visible_photo", { k: key })).data === true;
    },
    async allowed() {
      const server = createClient(url, serverKey());
      const limit = photoLimit(req.headers, Deno.env.get("JAWL_PROXY_KEY"));
      return (await server.rpc("rate_ok", limit)).data === true;
    },
    async download(key) {
      // The privileged client never inherits the incoming bearer header.
      const server = createClient(url, serverKey());
      const { data: path } = await server.rpc("photo_path", { k: key });
      if (!path) return null;
      return (await server.storage.from("jawl-proof").download(path)).data;
    },
  });
});
