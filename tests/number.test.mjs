import { test } from "node:test";
import assert from "node:assert/strict";
import { figure } from "../src/core/number.ts";

test("amounts are grouped for reading without changing the value", () => {
  for (const [value, shown] of [
    ["19440000", "19,440,000"],
    ["19440.000", "19,440"],
    ["2.750", "2.75"],
    ["0", "0"],
    ["100", "100"],
    ["-1234.5", "-1,234.5"],
    // Longer than a JavaScript number can hold.
    ["12345678901234567890.123456789012", "12,345,678,901,234,567,890.123456789012"],
    [36000, "36,000"],
    [1e21, "1e+21"],
  ])
    assert.equal(figure(value), shown);
});
