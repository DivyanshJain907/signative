import assert from "node:assert/strict";
import test from "node:test";
import { calculatePaper } from "@/lib/costing/paper.service";
import { DEFAULT_PRICING_CONFIGURATION } from "@/lib/costing/default-configuration";

test("paper weight is converted to kilograms before applying a per-kg rate", () => {
  const result = calculatePaper(
    {
      length: 10,
      breadth: 10,
      gsm: 100,
      numberOfSheets: 100,
      boxesPerSheet: 4,
      paperType: "SBS",
    },
    DEFAULT_PRICING_CONFIGURATION,
  );

  assert.equal(result.weight.toFixed(4), "0.6452");
  assert.equal(result.cost.toFixed(4), "51.6129");
  assert.equal(result.totalBoxes.toString(), "400");
});

test("paper costing rejects unsupported art paper GSM", () => {
  assert.throws(
    () =>
      calculatePaper(
        {
          length: 10,
          breadth: 10,
          gsm: 80,
          numberOfSheets: 100,
          boxesPerSheet: 4,
          paperType: "ART_PAPER",
        },
        DEFAULT_PRICING_CONFIGURATION,
      ),
    /Art Paper is configured for 90.170 GSM/,
  );
});
