import { QuotationCounter } from "@/models/QuotationCounter";

export function getIndianFinancialYear(date: Date) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const startYear = month >= 4 ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function formatQuotationNumber(financialYear: string, sequence: number) {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new Error("Quotation number sequence must be a positive integer.");
  }
  return `SIGN/${financialYear}/${String(sequence).padStart(4, "0")}`;
}

export async function nextQuotationNumber(
  at = new Date(),
) {
  const financialYear = getIndianFinancialYear(at);
  await QuotationCounter.init();
  let counter;
  try {
    counter = await QuotationCounter.findOneAndUpdate(
      { financialYear },
      { $inc: { sequence: 1 } },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    if (
      typeof error !== "object" ||
      error === null ||
      !("code" in error) ||
      error.code !== 11000
    ) {
      throw error;
    }
    counter = await QuotationCounter.findOneAndUpdate(
      { financialYear },
      { $inc: { sequence: 1 } },
      { new: true },
    );
  }
  if (!counter) throw new Error("Quotation number counter could not be allocated.");
  return formatQuotationNumber(financialYear, counter.sequence);
}
