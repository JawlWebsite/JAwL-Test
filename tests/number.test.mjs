import { test } from "node:test";
import assert from "node:assert/strict";
import { energy, figure } from "../src/core/number.ts";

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

test("energy reads in MJ or kJ and says when rounding hides joules", () => {
  for (const [joules, text, exact] of [
    ["5040000", "5.04 MJ", true],
    ["5039999", "5.04 MJ", false],
    ["99999", "100 kJ", false],
    ["100000", "0.1 MJ", true],
    ["36000", "36 kJ", true],
    ["999", "999 J", true],
    ["0", "0 MJ", true],
    ["1234567890", "1,234.57 MJ", false],
    ["-2750", "-2.75 kJ", true],
    ["", " J", true],
  ])
    assert.deepEqual(energy(joules), { text, exact }, joules);
});
