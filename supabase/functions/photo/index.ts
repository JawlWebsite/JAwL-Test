import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { photo } from "./handler.ts";

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const token = req.headers.get("authorization");
  return photo(req, {
    origin: Deno.env.get("ALLOWED_ORIGIN")!,
    async visible(key) {
      const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: token ? { Authorization: token } : {} },
      });
      return (await caller.rpc("visible_photo", { k: key })).data === true;
    },
    async download(key) {
      // The privileged client never inherits the incoming bearer header.
      const server = createClient(
        url,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      );
      const { data: path } = await server.rpc("photo_path", { k: key });
      if (!path) return null;
      return (await server.storage.from("jawl-proof").download(path)).data;
    },
  });
});
