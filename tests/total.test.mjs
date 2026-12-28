import test from "node:test";
import assert from "node:assert/strict";
import { total } from "../src/core/total.ts";

test("energy totals add exactly, beyond the range of ordinary numbers", () => {
  assert.equal(total(["2000"]), "2000");
  assert.equal(total(["99000", "2000000"]), "2099000");
  assert.equal(total(["0.1", "0.2"]), "0.3");
  assert.equal(total(["0"]), "0");
  assert.equal(total(["1000000000000000000", "0.000000000001"]), "1000000000000000000.000000000001");
});
