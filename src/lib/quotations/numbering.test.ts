import assert from "node:assert/strict";
import test from "node:test";
import {
  formatQuotationNumber,
  getIndianFinancialYear,
} from "@/lib/quotations/numbering";

test("uses the Indian financial year on either side of April 1", () => {
  assert.equal(getIndianFinancialYear(new Date("2026-03-31T18:29:00.000Z")), "2025-26");
  assert.equal(getIndianFinancialYear(new Date("2026-03-31T18:30:00.000Z")), "2026-27");
});

test("formats a padded, server-allocated sequence", () => {
  assert.equal(formatQuotationNumber("2026-27", 1), "SIGN/2026-27/0001");
  assert.equal(formatQuotationNumber("2026-27", 12345), "SIGN/2026-27/12345");
  assert.throws(() => formatQuotationNumber("2026-27", 0), /positive integer/);
});
