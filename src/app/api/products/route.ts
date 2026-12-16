import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { productSchema } from "@/lib/validation";
import { Product } from "@/models/Product";

export async function GET() {
  try {
    const actor = await requireUser();
    await connectToDatabase();
    const products = await Product.find(
      actor.role === "ADMIN" ? {} : { active: true },
    )
      .sort({ name: 1 })
      .lean();
    return NextResponse.json({ products });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser("ADMIN");
    const parsed = productSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    const product = await Product.create({
      ...parsed.data,
      createdBy: actor.id,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "product.created",
      entityType: "Product",
      entityId: product._id.toString(),
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
