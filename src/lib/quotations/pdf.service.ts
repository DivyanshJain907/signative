import Decimal from "decimal.js";
import path from "node:path";
import PDFDocument from "pdfkit";

const regularFont = path.join(process.cwd(), "public", "fonts", "SegoeUI-Regular.ttf");
const boldFont = path.join(process.cwd(), "public", "fonts", "SegoeUI-Bold.ttf");
const quotationTerms = [
  "GST & Freight: GST and freight charges are extra and are not included in the quoted prices.",
  "Payment Term: 50% advance with purchase order / confirmation; balance 50% payable before dispatch.",
  "Artwork Approval: Production will commence only after final artwork/specification approval from the client.",
  "Lead time shall commence after three (3) working days from receipt of the final Purchase Order / confirmation, subject to compliance with the applicable payment terms.",
  "Lead Time: Dispatch within 15-20 working days from receipt of advance and final artwork approval.",
  "Customized products cannot be cancelled or returned once production has commenced.",
  "Designing / Artwork: Designing, sampling, or other special development charges, wherever applicable, are extra unless specifically included above.",
  "Validity: This quotation is valid for the period mentioned above and is subject to material availability and market conditions.",
  "Transit Packaging: Any special packaging requirements, including customized cartons, labeling, or non-standard packaging, shall be charged additionally as applicable and communicated in advance.",
];

export type ClientFacingQuotation = {
  quotationNumber: string;
  quotationDate: Date;
  validUntil?: Date;
  client: {
    name: string;
    companyName?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
  salesPersonName?: string;
  product: {
    name: string;
    description?: string;
    dimensions?: string;
    imageData?: string;
  };
  products?: Array<{
    name: string;
    description?: string;
    dimensions?: string;
    imageData?: string;
    specifications?: Record<string, unknown>;
    quantity: number;
    quotedAmount?: number;
  }>;
  specifications?: Record<string, unknown>;
  finalSellingPrice: string;
  company: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    authorizedSignatory?: string;
    taxEnabled: boolean;
    taxLabel: string;
    taxRatePercent: number;
  };
};

const money = (amount: Decimal.Value) => {
  const [whole, fraction] = new Decimal(amount).toFixed(
    2,
    Decimal.ROUND_HALF_UP,
  ).split(".");
  const leading = whole.slice(0, -3);
  const ending = whole.slice(-3);
  const groupedLeading = leading.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `₹${groupedLeading ? `${groupedLeading},` : ""}${ending}.${fraction}`;
};

const date = (value: Date) =>
  value.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata",
  }).replaceAll(" ", "-");

function productQuotationColumns(
  product: NonNullable<ClientFacingQuotation["products"]>[number],
) {
  const specifications = product.specifications ?? {};
  const paper = specifications.paper as Record<string, unknown> | undefined;
  const printing = specifications.printing as Record<string, unknown> | undefined;
  const paperType = String(paper?.paperType ?? "").replaceAll("_", " ");
  const paperGsm = paper?.gsm ? `${String(paper.gsm)} GSM` : "";
  const laminations = Array.isArray(specifications.laminations)
    ? specifications.laminations.map((value) => String(value).replaceAll("_", " "))
    : [];
  const treatment = specifications.treatment as
    | Record<string, unknown>
    | undefined;
  const treatments: string[] = [];
  if (treatment) {
    const selections = [
      ["Hot foiling", treatment.hotFoiling],
      ["Hybrid UV", treatment.hybridUv],
      ["Spot UV", treatment.spotUv],
    ] as const;
    for (const [label, raw] of selections) {
      if (
        raw &&
        typeof raw === "object" &&
        "required" in raw &&
        raw.required
      ) {
        treatments.push(label);
      }
    }
    if (treatment.varnishRequired) treatments.push("Varnish");
  }
  const corrosion = specifications.corrosion as
    | Record<string, unknown>
    | undefined;
  const remarks: string[] = [];
  if (corrosion?.required) {
    remarks.push(`${String(corrosion.type ?? "Selected").replaceAll("_", " ")} corrosion`);
  }
  if (Array.isArray(specifications.pvcPet) && specifications.pvcPet.length) {
    remarks.push("With PVC / PET");
  }
  const printingLabel =
    printing?.side === "NONE"
      ? "Not required"
      : printing?.side === "BOTH_SIDES"
        ? "Both sides"
        : printing?.side === "SINGLE_SIDE"
          ? "One side"
          : "—";

  return [
    String(product.name || "Product"),
    printingLabel,
    String(product.dimensions || "—"),
    [paperType, paperGsm].filter(Boolean).join(" / ") || "—",
    laminations.join(", ") || "—",
    treatments.join(", ") || "—",
    remarks.join(", ") || "—",
    Math.max(1, product.quantity).toLocaleString("en-IN"),
    product.quotedAmount === undefined
      ? "—"
      : money(new Decimal(product.quotedAmount).div(Math.max(1, product.quantity))),
  ];
}

export function generateQuotationPdf(quotation: ClientFacingQuotation) {
  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({
      size: "A4",
      margins: { top: 20, right: 20, bottom: 35, left: 20 },
      bufferPages: true,
      compress: false,
    });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("error", reject);
    document.on("end", () => resolve(Buffer.concat(chunks)));

    const left = 20;
    const right = 575;
    const width = right - left;
    let y = 15;
    const bottom = 785;
    const magenta = "#bd1458";
    const palePink = "#fff4f8";
    const tableColumns = [
      { label: "Sr.", width: 25, align: "center" as const },
      { label: "Product", width: 65, align: "left" as const },
      { label: "Printing", width: 58, align: "center" as const },
      { label: "Size", width: 58, align: "center" as const },
      { label: "Paper / GSM", width: 62, align: "center" as const },
      { label: "Lamination", width: 48, align: "center" as const },
      { label: "Treatment", width: 65, align: "center" as const },
      { label: "Corrosion / Remark", width: 70, align: "center" as const },
      { label: "Quantity", width: 56, align: "center" as const },
      { label: "Rate / Pc.", width: 48, align: "center" as const },
    ];
    const ensureSpace = (height: number) => {
      if (y + height > bottom) {
        document.addPage();
        y = 30;
        return true;
      }
      return false;
    };
    const drawTableHeader = () => {
      const height = 26;
      document.rect(left, y, width, height).fill(magenta);
      let x = left;
      document.font(boldFont).fontSize(6.2).fillColor("#ffffff");
      for (const column of tableColumns) {
        document.text(column.label, x + 2, y + 9, {
          width: column.width - 4,
          align: column.align,
          lineBreak: false,
        });
        x += column.width;
      }
      y += height;
    };

    const products = quotation.products?.length
      ? quotation.products
      : [{
          ...quotation.product,
          specifications: quotation.specifications,
          quantity: Math.max(1, Number(
            (quotation.specifications?.paper as Record<string, unknown> | undefined)?.totalBoxes ?? 1,
          )),
          quotedAmount: Number(quotation.finalSellingPrice),
        }];

    document.rect(left, y, width, 54).fill(magenta);
    document.rect(left + 325, y, width - 325, 54).fill("#f2f2f2");
    document.font(boldFont).fontSize(15).fillColor("#ffffff").text(
      quotation.company.name || "SIGNATIVE",
      left + 12,
      y + 17,
      { width: 300, lineBreak: false, ellipsis: true },
    );
    document.font(boldFont).fontSize(11).fillColor("#111827").text(
      "CUSTOMIZED PRODUCT QUOTATION",
      left + 332,
      y + 20,
      { width: width - 339, align: "right", lineBreak: false, ellipsis: true },
    );
    y += 54;
    document.rect(left, y, width, 24).fill("#f9e8ef");
    const contactLine = [
      quotation.company.address,
      quotation.company.phone,
      quotation.company.email,
    ].filter(Boolean).join("  ·  ");
    if (contactLine) {
      document.font(boldFont).fontSize(7).fillColor("#78213f").text(
        contactLine,
        left + 8,
        y + 8,
        { width: width - 16, lineBreak: false, ellipsis: true },
      );
    }
    y += 34;

    const metadataCell = (
      x: number,
      top: number,
      cellWidth: number,
      labelWidth: number,
      label: string,
      value: string,
    ) => {
      document.font(boldFont).fontSize(6.4).fillColor("#555555").text(
        label,
        x,
        top + 8,
        { width: labelWidth - 4, lineBreak: false, ellipsis: true },
      );
      document.rect(x + labelWidth, top, cellWidth - labelWidth, 23)
        .fillAndStroke(palePink, "#f5dfe8");
      document.font(boldFont).fontSize(7.5).fillColor("#222222").text(
        value || "—",
        x + labelWidth + 6,
        top + 8,
        { width: cellWidth - labelWidth - 12, lineBreak: false, ellipsis: true },
      );
    };
    metadataCell(left + 2, y, 188, 69, "Quotation No.", quotation.quotationNumber);
    metadataCell(left + 200, y, 190, 76, "Quotation Date", date(quotation.quotationDate));
    metadataCell(left + 400, y, 155, 61, "Valid Until", quotation.validUntil ? date(quotation.validUntil) : "—");
    y += 34;
    metadataCell(left + 2, y, 285, 65, "Prepared For", quotation.client.companyName || quotation.client.name);
    metadataCell(left + 300, y, 255, 75, "Sales Person", quotation.salesPersonName || "—");
    y += 40;

    drawTableHeader();
    products.forEach((product, index) => {
      const values = [String(index + 1), ...productQuotationColumns(product)];
      document.font(regularFont).fontSize(6.5);
      const cellHeights = values.map((value, cellIndex) =>
        document.heightOfString(value, {
          width: tableColumns[cellIndex].width - 8,
          lineGap: 1,
        }),
      );
      const rowHeight = Math.max(34, ...cellHeights.map((height) => height + 12));
      if (ensureSpace(rowHeight)) drawTableHeader();
      const rowTop = y;
      document.rect(left, rowTop, width, rowHeight)
        .fillAndStroke(index % 2 === 0 ? "#ffffff" : "#fff8fb", "#e4d9de");
      let x = left;
      values.forEach((value, cellIndex) => {
        const column = tableColumns[cellIndex];
        document.rect(x, rowTop, column.width, rowHeight).strokeColor("#e4d9de").lineWidth(0.4).stroke();
        document.font(regularFont).fontSize(6.5).fillColor("#222222").text(
          value,
          x + 4,
          rowTop + 6,
          {
            width: column.width - 8,
            align: column.align,
            lineGap: 1,
          },
        );
        x += column.width;
      });
      y += rowHeight;
    });

    const total = new Decimal(quotation.finalSellingPrice);
    const tax =
      quotation.company.taxEnabled && quotation.company.taxRatePercent > 0
        ? total
            .mul(quotation.company.taxRatePercent)
            .div(100)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        : new Decimal(0);
    const grandTotal = total.plus(tax);
    if (quotation.company.taxEnabled && quotation.company.taxRatePercent > 0) {
      y += 10;
      ensureSpace(34);
      document.font(boldFont).fontSize(7).fillColor("#333333").text(
        `Subtotal ${money(total)}    ${quotation.company.taxLabel} (${quotation.company.taxRatePercent}%) ${money(tax)}    Total ${money(grandTotal)}`,
        left,
        y,
        { width, align: "right" },
      );
      y += 18;
    }

    y += 7;
    ensureSpace(31);
    document.font("Helvetica-Oblique").fontSize(7).fillColor("#444444").text(
      "Prices are based on the specifications and quantities shown. Changes to specifications, quantity, artwork, or process may affect the quoted price.",
      left + 7,
      y,
      { width: width - 14, align: "left" },
    );
    y += 27;

    ensureSpace(25);
    document.rect(left, y, width, 22).fill("#5b5b5b");
    document.font(boldFont).fontSize(8).fillColor("#ffffff").text(
      "QUOTATION TERMS & CONDITIONS",
      left + 5,
      y + 7,
      { width: width - 10 },
    );
    y += 29;
    quotationTerms.forEach((term, index) => {
      document.font(regularFont).fontSize(7);
      const text = `${index + 1}. ${term}`;
      const termHeight = document.heightOfString(text, { width: width - 18, lineGap: 1 });
      ensureSpace(termHeight + 7);
      document.fillColor("#333333").text(text, left + 7, y, {
        width: width - 14,
        lineGap: 1,
      });
      y += termHeight + 7;
    });
    if (quotation.company.authorizedSignatory) {
      ensureSpace(33);
      document.font(boldFont).fontSize(8).fillColor("#222222").text(
        quotation.company.authorizedSignatory,
        left + 7,
        y + 5,
      );
      document.font(regularFont).fontSize(7).fillColor("#666666").text(
        "Authorized signatory",
        left + 7,
        y + 17,
      );
    }

    const pages = document.bufferedPageRange();
    for (let index = 0; index < pages.count; index += 1) {
      document.switchToPage(index);
      document
        .font(regularFont)
        .fontSize(7)
        .fillColor("#6b7280")
        .text(
          `${quotation.company.name}  ·  ${quotation.quotationNumber}  ·  Page ${index + 1} of ${pages.count}`,
          left,
          796,
          { width: width - 145, align: "center" },
        );
      document
        .font(boldFont)
        .fontSize(8)
        .fillColor(magenta)
        .text("www.signativeshop.com", right - 140, 795, {
          width: 140,
          align: "right",
          lineBreak: false,
        });
    }
    document.end();
  });
}
