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
    products: Array.from({ length: 20 }, (_, index) => ({
      name: `Carton ${index + 1}`,
      quantity: 1,
      quotedAmount: index === 0 ? 130000 : 0,
    })),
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
  assert.ok(extracted.text.includes("Example Company"));
  assert.ok(extracted.text.includes("₹1,30,000.00"));
  assert.ok(extracted.text.includes("GST & Freight"));
  assert.ok(extracted.text.includes("15-20 working days"));
  assert.ok(extracted.text.includes("Transit Packaging"));
  assert.ok(extracted.text.includes("www.signativeshop.com"));
  assert.ok(!extracted.text.includes("987654.32"));
  assert.ok(!extracted.text.includes("999999.99"));
  assert.ok(!extracted.text.includes("PRIVATE_RATE_42"));
});

test("renders the quotation table with each product's quantity and unit rate", async () => {
  const pdf = await generateQuotationPdf({
    quotationNumber: "SIGN/2026-27/0002",
    quotationDate: new Date("2026-12-01T00:00:00.000Z"),
    client: { name: "Example Client" },
    salesPersonName: "Example Salesperson",
    product: { name: "First product" },
    products: [
      { name: "Small carton", dimensions: "8 × 4 in", quantity: 100, quotedAmount: 30 },
      { name: "Large carton", dimensions: "12 × 6 in", quantity: 50, quotedAmount: 70 },
    ],
    finalSellingPrice: "100.00",
    company: {
      name: "SIGNATIVE",
      taxEnabled: false,
      taxLabel: "GST",
      taxRatePercent: 0,
    },
  });
  const parser = new PDFParse({ data: pdf });
  const extracted = await parser.getText();
  await parser.destroy();
  assert.ok(extracted.text.includes("CUSTOMIZED PRODUCT QUOTATION"));
  assert.ok(extracted.text.includes("Quotation No."));
  assert.ok(extracted.text.includes("Sales Person"));
  assert.ok(extracted.text.includes("Small carton"));
  assert.ok(extracted.text.includes("Large carton"));
  assert.ok(extracted.text.includes("₹0.30"));
  assert.ok(extracted.text.includes("₹1.40"));
});
