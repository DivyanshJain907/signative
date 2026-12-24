import { createHash } from "node:crypto";
import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import {
  generateQuotationPdf,
  type ClientFacingQuotation,
} from "@/lib/quotations/pdf.service";
import { canAccessQuotation } from "@/lib/quotations/access";
import { Client } from "@/models/Client";
import { CompanySettings } from "@/models/CompanySettings";
import { Quotation } from "@/models/Quotation";

type RouteContext = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    await connectToDatabase();
    const quotation = await Quotation.findById(id).lean();
    if (!quotation || !canAccessQuotation(quotation, actor.id, actor.role)) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    if (
      !["APPROVED", "SENT_TO_CLIENT", "ACCEPTED", "DECLINED", "EXPIRED", "SENT"].includes(
        quotation.status,
      )
    ) {
      return NextResponse.json(
        { error: "A client PDF is available only after approval or finalization." },
        { status: 409 },
      );
    }
    const [client, settings] = await Promise.all([
      quotation.clientSnapshot
        ? Promise.resolve(null)
        : Client.findById(quotation.client)
            .select("name companyName email phone address")
            .lean(),
      CompanySettings.findOne({ key: "company" }).lean(),
    ]);
    const product = quotation.productSnapshot ?? {
      name: quotation.items?.[0]?.description ?? "Packaging product",
      description: "",
      dimensions: "",
    };
    const finalSellingPrice =
      quotation.finalSellingPrice ?? String(quotation.grandTotal);
    if (!finalSellingPrice || !Number.isFinite(Number(finalSellingPrice))) {
      return NextResponse.json(
        { error: "A client-facing price has not been finalized." },
        { status: 409 },
      );
    }
    const company = settings;
    const dto: ClientFacingQuotation = {
      quotationNumber: quotation.quotationNumber,
      quotationDate: quotation.createdAt ?? quotation.updatedAt ?? new Date(),
      validUntil: quotation.validUntil ?? undefined,
      client: quotation.clientSnapshot
        ? {
            name: quotation.clientSnapshot.name,
            companyName: quotation.clientSnapshot.companyName ?? undefined,
            email: quotation.clientSnapshot.email ?? undefined,
            phone: quotation.clientSnapshot.phone ?? undefined,
            address: quotation.clientSnapshot.address ?? undefined,
          }
        : {
            name: client?.name ?? "Client",
            companyName: client?.companyName ?? undefined,
            email: client?.email ?? undefined,
            phone: client?.phone ?? undefined,
            address: client?.address ?? undefined,
          },
      product: {
        name: product.name,
        description: product.description ?? "",
        dimensions: product.dimensions ?? "",
        imageData: product.imageData ?? undefined,
      },
      specifications: quotation.productionSpecifications as
        | Record<string, unknown>
        | undefined,
      finalSellingPrice,
      company: {
        name: company?.companyName ?? "SIGNATIVE",
        email: company?.email,
        phone: company?.phone,
        address: company?.address,
        paymentTerms: company?.paymentTerms,
        deliveryTerms: company?.deliveryTerms,
        conditions: company?.quotationConditions,
        authorizedSignatory: company?.authorizedSignatory,
        taxEnabled: company?.taxEnabled ?? false,
        taxLabel: company?.taxLabel ?? "GST",
        taxRatePercent: company?.taxRatePercent ?? 0,
      },
    };
    const pdf = await generateQuotationPdf(dto);
    const sha256 = createHash("sha256").update(pdf).digest("hex");
    const fileName = `${quotation.quotationNumber.replaceAll("/", "-")}.pdf`;
    await Quotation.updateOne(
      { _id: quotation._id },
      {
        $push: {
          pdfMetadata: {
            generatedAt: new Date(),
            generatedBy: actor.id,
            fileName,
            sha256,
          },
        },
      },
    );
    await writeAuditLog({
      actorId: actor.id,
      action: "quotation.pdf_generated",
      entityType: "Quotation",
      entityId: quotation._id.toString(),
      details: { fileName, sha256 },
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
