export function canAccessQuotation(
  quotation: {
    createdBy: { toString(): string };
    permittedViewers?: Array<{ toString(): string }>;
  },
  actorId: string,
  role: string,
) {
  return (
    role === "ADMIN" ||
    quotation.createdBy.toString() === actorId ||
    quotation.permittedViewers?.some(
      (viewer) => viewer.toString() === actorId,
    ) === true
  );
}
