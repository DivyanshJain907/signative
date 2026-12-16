export class CostingRuleError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "INVALID_COSTING_INPUT"
      | "MISSING_PRICING"
      | "UNRESOLVED_BUSINESS_RULE"
      | "INCOMPATIBLE_TREATMENTS",
    public readonly status: 400 | 409 = 409,
  ) {
    super(message);
    this.name = "CostingRuleError";
  }
}
