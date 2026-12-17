import test from "node:test";
import assert from "node:assert/strict";
import {clientAddress, readBody} from "../supabase/functions/register/request.js";

test("ignore forwarded claims without trusted gateway", () => {
  const key = "a".repeat(40);
  const headers = new Headers({"x-forwarded-for":"192.0.2.5", "x-jawl-client-ip":"192.0.2.2"});
  assert.equal(clientAddress(headers,key), "unknown");
  headers.set("x-jawl-proxy-key",key);
  assert.equal(clientAddress(headers,key), "192.0.2.2");
  headers.set("x-jawl-client-ip", "192.0.2.2,192.0.2.3");
  assert.equal(clientAddress(headers,key), "unknown");
});
test("limit body while streaming", async () => {
  const read = body => readBody(new Request("https://example.org", {method:"POST", body}));
  assert.deepEqual(await read('{"a":"שם"}'), {a:"שם"});
  assert.equal(await read(" ".repeat(8192)+"{}"), null);
});
