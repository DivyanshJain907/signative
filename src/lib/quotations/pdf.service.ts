import Decimal from "decimal.js";
import * as PDFKitModule from "pdfkit";
import PDFDocument from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";

const registerStdFonts = (
  PDFKitModule as unknown as {
    registerStdFonts: (...fontData: unknown[]) => void;
  }
).registerStdFonts;

registerStdFonts(Helvetica, HelveticaBold);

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
  product: {
    name: string;
    description?: string;
    dimensions?: string;
    imageData?: string;
  };
  specifications?: Record<string, unknown>;
  finalSellingPrice: string;
  company: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    paymentTerms?: string;
    deliveryTerms?: string;
    conditions?: string;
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
  value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

function specificationRows(
  specifications: Record<string, unknown> | undefined,
) {
  if (!specifications) return [];
  const rows: Array<[string, string]> = [];
  const paper = specifications.paper as Record<string, unknown> | undefined;
  const printing = specifications.printing as Record<string, unknown> | undefined;
  if (paper) {
    rows.push([
      "Paper / material",
      `${String(paper.paperType ?? "")}, ${String(paper.gsm ?? "")} GSM, ${String(paper.length ?? "")} × ${String(paper.breadth ?? "")} in`,
    ]);
    rows.push([
      "Order quantity",
      `${String(paper.totalBoxes ?? Number(paper.numberOfSheets ?? 0) * Number(paper.boxesPerSheet ?? 0))} boxes (${String(paper.numberOfSheets ?? "")} sheets)`,
    ]);
  }
  if (printing) {
    rows.push([
      "Printing",
      printing.side === "BOTH_SIDES" ? "Both sides" : "Single side",
    ]);
  }
  const laminations = specifications.laminations;
  if (Array.isArray(laminations) && laminations.length) {
    rows.push(["Lamination", laminations.join(", ").replaceAll("_", " ")]);
  }
  const treatment = specifications.treatment as
    | Record<string, unknown>
    | undefined;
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
        rows.push([label, "Included"]);
      }
    }
    if (treatment.varnishRequired) rows.push(["Varnish", "Included"]);
  }
  const corrosion = specifications.corrosion as
    | Record<string, unknown>
    | undefined;
  if (corrosion?.required) {
    rows.push(["Corrosion", String(corrosion.type ?? "Selected")]);
  }
  const dieCutting = specifications.dieCutting as
    | Record<string, unknown>
    | undefined;
  if (dieCutting) {
    rows.push([
      "Die cutting",
      `${String(dieCutting.complexity ?? "").replaceAll("_", " ")}${dieCutting.newDieRequired ? `; new ${String(dieCutting.dieType ?? "").toLowerCase()} die` : ""}`,
    ]);
    if (dieCutting.embossBlockRequired) rows.push(["Emboss block", "Included"]);
  }
  const pasting = specifications.pasting as
    | Record<string, unknown>
    | undefined;
  if (pasting) {
    const selected = Object.entries(pasting)
      .filter(([, value]) => value !== "NONE")
      .map(([key, value]) => `${key.replaceAll(/([A-Z])/g, " $1")}: ${String(value).replaceAll("_", " ")}`);
    if (selected.length) rows.push(["Pasting", selected.join(", ")]);
  }
  const pvcPet = specifications.pvcPet;
  if (Array.isArray(pvcPet) && pvcPet.length) {
    rows.push([
      "PVC / PET",
      pvcPet
        .map((item) => {
          const entry = item as Record<string, unknown>;
          return `${String(entry.material).replaceAll("_", " ")} (${String(entry.sides)} sides)`;
        })
        .join("; "),
    ]);
  }
  return rows;
}

export function generateQuotationPdf(quotation: ClientFacingQuotation) {
  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({
      size: "A4",
      margins: { top: 44, right: 48, bottom: 56, left: 48 },
      bufferPages: true,
      compress: false,
    });
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("error", reject);
    document.on("end", () => resolve(Buffer.concat(chunks)));

    const left = 48;
    const right = 547;
    const width = right - left;
    let y = 44;
    const ensureSpace = (height: number) => {
      if (y + height > 740) {
        document.addPage();
        y = 44;
      }
    };
    const heading = (title: string) => {
      ensureSpace(32);
      document
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor("#214f66")
        .text(title.toUpperCase(), left, y);
      y += 20;
    };
    const row = (label: string, value: string) => {
      if (!value) return;
      document.font("Helvetica").fontSize(9);
      const valueHeight = document.heightOfString(value, { width: width - 165 });
      ensureSpace(Math.min(valueHeight + 8, 650));
      const startY = y;
      document.font("Helvetica").fontSize(9).fillColor("#64748b");
      document.text(label, left, startY, { width: 145 });
      document.font("Helvetica").fontSize(9).fillColor("#0f172a");
      document.text(value, left + 160, startY, { width: width - 165 });
      y = Math.max(startY + 20, document.y + 8);
      document
        .moveTo(left, y - 3)
        .lineTo(right, y - 3)
        .strokeColor("#e2e8f0")
        .lineWidth(0.5)
        .stroke();
    };

    document
      .font("Helvetica-Bold")
      .fontSize(23)
      .fillColor("#214f66")
      .text(quotation.company.name || "SIGNATIVE", left, y);
    document
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748b")
      .text(
        [quotation.company.address, quotation.company.phone, quotation.company.email]
          .filter(Boolean)
          .join("  |  "),
        left,
        y + 31,
        { width },
      );
    document
      .font("Helvetica-Bold")
      .fontSize(16)
      .fillColor("#0f172a")
      .text("QUOTATION", 365, y + 1, { width: 182, align: "right" });
    document
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#475569")
      .text(
        `${quotation.quotationNumber}\nDate: ${date(quotation.quotationDate)}${quotation.validUntil ? `\nValid until: ${date(quotation.validUntil)}` : ""}`,
        365,
        y + 24,
        { width: 182, align: "right", lineGap: 3 },
      );
    y += 76;
    document
      .moveTo(left, y)
      .lineTo(right, y)
      .strokeColor("#214f66")
      .lineWidth(1)
      .stroke();
    y += 19;

    heading("Prepared for");
    row("Client", quotation.client.name);
    if (quotation.client.companyName) row("Company", quotation.client.companyName);
    if (quotation.client.phone) row("Phone", quotation.client.phone);
    if (quotation.client.email) row("Email", quotation.client.email);
    if (quotation.client.address) row("Address", quotation.client.address);

    heading("Product and specifications");
    row("Product", quotation.product.name);
    if (quotation.product.description) {
      row("Description", quotation.product.description);
    }
    if (quotation.product.dimensions) {
      row("Product dimensions", quotation.product.dimensions);
    }
    const imageMatch = quotation.product.imageData?.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
    if (imageMatch) {
      const image = Buffer.from(imageMatch[2], "base64");
      ensureSpace(150);
      document.font("Helvetica-Bold").fontSize(9).fillColor("#64748b").text("Product image", left, y);
      y += 15;
      try {
        document.image(image, left, y, { fit: [width, 135], align: "center", valign: "center" });
        y += 145;
      } catch {
        // Ignore an invalid stored image and continue generating the quotation.
      }
    }
    for (const [label, value] of specificationRows(quotation.specifications)) {
      row(label, value);
    }

    const total = new Decimal(quotation.finalSellingPrice);
    const tax =
      quotation.company.taxEnabled && quotation.company.taxRatePercent > 0
        ? total
            .mul(quotation.company.taxRatePercent)
            .div(100)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        : new Decimal(0);
    const grandTotal = total.plus(tax);
    ensureSpace(110);
    heading("Pricing");
    const columns = [left, left + 245, left + 330, right];
    document.rect(left, y, width, 22).fill("#edf3f5");
    document
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor("#214f66")
      .text("Description", columns[0] + 8, y + 7);
    document.text("Qty", columns[1], y + 7, { width: 65, align: "right" });
    document.text("Unit price", columns[2], y + 7, { width: 90, align: "right" });
    document.text("Amount", columns[3] - 95, y + 7, { width: 87, align: "right" });
    y += 22;
    const paperSpecifications = quotation.specifications?.paper as
      | Record<string, unknown>
      | undefined;
    const quantity = Math.max(
      1,
      Number(
        paperSpecifications?.totalBoxes ??
          Number(paperSpecifications?.numberOfSheets ?? 1) *
            Number(paperSpecifications?.boxesPerSheet ?? 1),
      ),
    );
    const unitPrice = total.div(quantity);
    document.font("Helvetica").fontSize(9).fillColor("#0f172a");
    document.text(quotation.product.name, columns[0] + 8, y + 8, { width: 225 });
    document.text(quantity.toLocaleString("en-IN"), columns[1], y + 8, {
      width: 65,
      align: "right",
    });
    document.text(money(unitPrice), columns[2], y + 8, {
      width: 90,
      align: "right",
    });
    document.text(money(total), columns[3] - 95, y + 8, {
      width: 87,
      align: "right",
    });
    y += 34;
    if (quotation.company.taxEnabled && quotation.company.taxRatePercent > 0) {
      row("Subtotal", money(total));
      row(
        `${quotation.company.taxLabel} (${quotation.company.taxRatePercent}%)`,
        money(tax),
      );
    }
    document
      .moveTo(left, y)
      .lineTo(right, y)
      .strokeColor("#cbd5e1")
      .stroke();
    y += 9;
    document.font("Helvetica-Bold").fontSize(11).fillColor("#0f172a");
    document.text("Total quotation amount", left, y + 3);
    document.text(money(grandTotal), left, y + 3, {
      width,
      align: "right",
    });
    y += 35;

    if (quotation.company.paymentTerms) {
      heading("Payment terms");
      row("Terms", quotation.company.paymentTerms);
    }
    if (quotation.company.deliveryTerms) {
      heading("Delivery terms");
      row("Terms", quotation.company.deliveryTerms);
    }
    if (quotation.company.conditions) {
      heading("Notes and conditions");
      row("Conditions", quotation.company.conditions);
    }
    ensureSpace(55);
    if (quotation.company.authorizedSignatory) {
      document
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#0f172a")
        .text(quotation.company.authorizedSignatory, left, y + 14);
      document
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748b")
        .text("Authorized signatory", left, y + 28);
    }

    const pages = document.bufferedPageRange();
    for (let index = 0; index < pages.count; index += 1) {
      document.switchToPage(index);
      document
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#94a3b8")
        .text(
          `${quotation.company.name}  ·  ${quotation.quotationNumber}  ·  Page ${index + 1} of ${pages.count}`,
          left,
          775,
          { width, align: "center" },
        );
    }
    document.end();
  });
}
