import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthorizationError } from "@/lib/authorization";
import { CostingRuleError } from "@/lib/costing/errors";

export function handleApiError(error: unknown) {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }

  if (error instanceof CostingRuleError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Invalid request data.", details: error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return NextResponse.json(
      { error: "A record with that unique value already exists." },
      { status: 409 },
    );
  }

  console.error("API request failed:", error);
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 },
  );
}
