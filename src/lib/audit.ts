import { AuditLog } from "@/models/AuditLog";

export async function writeAuditLog(input: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  const { actorId, ...details } = input;
  await AuditLog.create({ ...details, actor: actorId });
}
