import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireUser } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { connectToDatabase } from "@/lib/db";
import { productSchema } from "@/lib/validation";
import { Product } from "@/models/Product";

type RouteContext = { params: Promise<{ id: string }> };
const productPatchSchema = productSchema.partial();

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await requireUser("ADMIN");
    const { id } = await context.params;
    const parsed = productPatchSchema.safeParse(await request.json());
    if (!parsed.success) throw parsed.error;

    await connectToDatabase();
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true },
    ).lean();
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "product.updated",
      entityType: "Product",
      entityId: id,
      details: { changedFields: Object.keys(parsed.data) },
    });
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
