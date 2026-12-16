export type UserRole = "ADMIN" | "EMPLOYEE";

export type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: UserRole;
};

export type SafeQuotation = {
  _id: string;
  quotationNumber: string;
  client: { _id: string; name: string };
  createdBy: { _id: string; name: string };
  status: "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED";
  createdAt: string;
  items: Array<{
    description: string;
    quantity: number;
    quotedAmount: number;
  }>;
  grandTotal: number;
  notes?: string;
};
