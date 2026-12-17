import test from "node:test";
import assert from "node:assert/strict";
import { newPrice, roundPrice } from "../lib/pricing.ts";

test("percent increase with rounding to 100", () => {
  assert.equal(newPrice(3200, "percent", 8, "100"), 3500); // 3456 -> 3500
  assert.equal(newPrice(5200, "percent", 8, "100"), 5600); // 5616 -> 5600
});
test("no rounding yields whole pesos", () => { assert.equal(newPrice(2600, "percent", 8, "none"), 2808); });
test("negative percent and fixed amount", () => {
  assert.equal(newPrice(10000, "percent", -10, "none"), 9000);
  assert.equal(newPrice(2500, "amount", 500, "none"), 3000);
});
test("never negative", () => { assert.equal(newPrice(100, "amount", -500, "none"), 0); });
test("roundPrice steps", () => { assert.equal(roundPrice(1234, "10"), 1230); assert.equal(roundPrice(1275, "50"), 1300); });
