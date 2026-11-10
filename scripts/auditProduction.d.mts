type AuditFinding = {
  severity?: string;
  nodes?: string[];
  via?: Array<string | { url?: string }>;
};

type AuditReport = {
  error?: unknown;
  vulnerabilities?: Record<string, AuditFinding>;
};

type DependencyLockfile = {
  packages?: Record<string, { version?: string }>;
};

type AuditEvaluation = {
  passed: boolean;
  status: string;
  message: string;
};

export function evaluateProductionAudit(
  audit: AuditReport,
  lockfile: DependencyLockfile,
): AuditEvaluation;
