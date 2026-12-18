import type { AuditReport } from "./types";

export function serializeReport(report: AuditReport): string {
  return JSON.stringify(report, null, 2) + "\n";
}
