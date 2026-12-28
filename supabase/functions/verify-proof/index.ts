import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { COMMUNITY } from "../_shared/community.js";
import { publicKey, serverKey } from "../_shared/keys.ts";
import { verifyProof } from "./handler.ts";

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const server = createClient(url, serverKey());
  return verifyProof(req, {
    origin: Deno.env.get("ALLOWED_ORIGIN")!,
    async ticket(id) {
      const caller = createClient(url, publicKey(), {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      });
      return (
        await caller.rpc("proof_ticket", { c: COMMUNITY, request_id: id })
      ).data;
    },
    async download(path) {
      return (await server.storage.from("jawl-proof").download(path)).data;
    },
    async record(ticket, digest) {
      return (
        (
          await server.rpc("record_proof", {
            p: ticket.path,
            oid: ticket.object_id,
            rev: ticket.revision,
            fingerprint: digest,
          })
        ).data === true
      );
    },
  });
});
