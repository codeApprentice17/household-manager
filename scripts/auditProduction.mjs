import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const acceptedPackages = {
  "@grpc/grpc-js": {
    version: "1.9.16",
    via: [
      "GHSA-f596-whhp-79r4",
      "GHSA-m9gg-hp2v-232j",
    ],
  },
  "@firebase/firestore": {
    version: "4.19.1",
    via: ["@grpc/grpc-js"],
  },
  "@firebase/firestore-compat": {
    version: "0.4.17",
    via: ["@firebase/firestore"],
  },
  firebase: {
    version: "13.2.0",
    via: ["@firebase/firestore", "@firebase/firestore-compat"],
  },
};

function sorted(values) {
  return [...values].sort();
}

function sameValues(actual, expected) {
  return JSON.stringify(sorted(actual)) === JSON.stringify(sorted(expected));
}

function getAdvisoryIds(via) {
  return via
    .filter((entry) => typeof entry === "object" && entry !== null)
    .map((entry) => entry.url?.split("/").at(-1))
    .filter(Boolean);
}

export function evaluateProductionAudit(audit, lockfile) {
  if (audit.error) {
    return {
      passed: false,
      status: "audit-error",
      message: "npm audit did not return a valid vulnerability assessment.",
    };
  }

  const vulnerabilities = audit.vulnerabilities ?? {};
  const packageNames = Object.keys(vulnerabilities);

  if (packageNames.length === 0) {
    return {
      passed: true,
      status: "clean",
      message: "Production dependency audit found no vulnerabilities.",
    };
  }

  if (!sameValues(packageNames, Object.keys(acceptedPackages))) {
    return {
      passed: false,
      status: "unexpected-findings",
      message: `Unexpected production vulnerability packages: ${packageNames.join(", ")}`,
    };
  }

  for (const [packageName, acceptedFinding] of Object.entries(acceptedPackages)) {
    const packagePath = `node_modules/${packageName}`;
    const actualVersion = lockfile.packages?.[packagePath]?.version;
    const finding = vulnerabilities[packageName];
    const actualVia = packageName === "@grpc/grpc-js"
      ? getAdvisoryIds(finding.via ?? [])
      : finding.via ?? [];

    if (actualVersion !== acceptedFinding.version) {
      return {
        passed: false,
        status: "unreviewed-version",
        message: `${packageName} changed from the reviewed version ${acceptedFinding.version} to ${actualVersion ?? "unknown"}. Review the dependency exception again.`,
      };
    }

    if (
      !sameValues(finding.nodes ?? [], [packagePath]) ||
      !sameValues(actualVia, acceptedFinding.via) ||
      finding.severity !== "high"
    ) {
      return {
        passed: false,
        status: "unexpected-finding-details",
        message: `The production audit finding for ${packageName} differs from the specifically approved dependency exception.`,
      };
    }
  }

  return {
    passed: true,
    status: "accepted-exception",
    message:
      "Production audit contains only the approved Firebase Firestore gRPC dependency findings (GHSA-m9gg-hp2v-232j and GHSA-f596-whhp-79r4). The exception remains active and is not a clean audit.",
  };
}

function runProductionAudit() {
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const auditProcess = spawnSync(npmCommand, ["audit", "--omit=dev", "--json"], {
    encoding: "utf8",
  });

  let audit;

  try {
    audit = JSON.parse(auditProcess.stdout);
  } catch {
    process.stderr.write(auditProcess.stderr || auditProcess.stdout);
    process.exitCode = 1;
    return;
  }

  if (
    auditProcess.status !== 0 &&
    Object.keys(audit.vulnerabilities ?? {}).length === 0
  ) {
    console.error("FAIL: npm audit exited unsuccessfully without vulnerability results.");
    process.exitCode = 1;
    return;
  }

  const lockfile = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const result = evaluateProductionAudit(audit, lockfile);
  const output = result.passed ? console.log : console.error;

  output(`${result.status.toUpperCase()}: ${result.message}`);

  if (!result.passed || auditProcess.error) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  runProductionAudit();
}
