import assert from "node:assert/strict";
import test from "node:test";
import { PDFParse } from "pdf-parse";
import {
  generateQuotationPdf,
  type ClientFacingQuotation,
} from "@/lib/quotations/pdf.service";

test("generates a multi-page client PDF without serializing internal pricing", async () => {
  const publicDetails: ClientFacingQuotation = {
    quotationNumber: "SIGN/2026-27/0001",
    quotationDate: new Date("2026-12-01T00:00:00.000Z"),
    validUntil: new Date("2026-12-31T00:00:00.000Z"),
    client: { name: "Example Client", companyName: "Example Company" },
    product: { name: "Printed carton", dimensions: "10 × 5 × 3 in" },
    specifications: {
      paper: {
        paperType: "SBS",
        gsm: 350,
        length: 20,
        breadth: 30,
        numberOfSheets: 1000,
        boxesPerSheet: 4,
      },
      printing: { side: "BOTH_SIDES" },
      laminations: ["MATT"],
      pasting: { window: "THREE_TO_FIVE_INCH", side: "NONE" },
    },
    finalSellingPrice: "130000.00",
    company: {
      name: "SIGNATIVE",
      phone: "+91 00000 00000",
      taxEnabled: true,
      taxLabel: "GST",
      taxRatePercent: 18,
      paymentTerms: `50% advance. ${"Payment terms apply to each confirmed production batch. ".repeat(20)}`,
      deliveryTerms: `Delivery scheduling is subject to final artwork approval. ${"Delivery terms apply to the agreed dispatch plan. ".repeat(20)}`,
      conditions: `Specifications and pricing are subject to final client approval. ${"All production begins only after artwork and written terms are confirmed. ".repeat(30)}`,
    },
  };
  const dtoWithPrivateData = Object.assign(publicDetails, {
    productionCost: "987654.32",
    upliftPercentage: 999,
    profitAmount: "999999.99",
    internalRateCode: "PRIVATE_RATE_42",
  });
  const pdf = await generateQuotationPdf(dtoWithPrivateData);
  const contents = pdf.toString("latin1");
  const parser = new PDFParse({ data: pdf });
  const extracted = await parser.getText();
  await parser.destroy();
  assert.ok(pdf.length > 2000);
  assert.ok((contents.match(/\/Type \/Page\b/g) ?? []).length > 1);
  assert.ok(extracted.text.includes("Example Client"));
  assert.ok(extracted.text.includes("₹1,30,000.00"));
  assert.ok(!extracted.text.includes("987654.32"));
  assert.ok(!extracted.text.includes("999999.99"));
  assert.ok(!extracted.text.includes("PRIVATE_RATE_42"));
});
