import { describe, expect, it } from "vitest";

import { evaluateProductionAudit } from "../../scripts/auditProduction.mjs";

const packageVersions = {
  "node_modules/firebase": { version: "13.2.0" },
  "node_modules/@firebase/firestore": { version: "4.19.1" },
  "node_modules/@firebase/firestore-compat": { version: "0.4.17" },
  "node_modules/@grpc/grpc-js": { version: "1.9.16" },
};

function createAcceptedAudit(): {
  vulnerabilities: Record<
    string,
    { severity: string; nodes: string[]; via: Array<string | { url: string }> }
  >;
} {
  return {
    vulnerabilities: {
      "@grpc/grpc-js": {
        severity: "high",
        nodes: ["node_modules/@grpc/grpc-js"],
        via: [
          { url: "https://github.com/advisories/GHSA-m9gg-hp2v-232j" },
          { url: "https://github.com/advisories/GHSA-f596-whhp-79r4" },
        ],
      },
      "@firebase/firestore": {
        severity: "high",
        nodes: ["node_modules/@firebase/firestore"],
        via: ["@grpc/grpc-js"],
      },
      "@firebase/firestore-compat": {
        severity: "high",
        nodes: ["node_modules/@firebase/firestore-compat"],
        via: ["@firebase/firestore"],
      },
      firebase: {
        severity: "high",
        nodes: ["node_modules/firebase"],
        via: ["@firebase/firestore", "@firebase/firestore-compat"],
      },
    },
  };
}

describe("production dependency audit policy", () => {
  it("passes when there are no production vulnerabilities", () => {
    expect(
      evaluateProductionAudit({ vulnerabilities: {} }, { packages: {} }),
    ).toMatchObject({ passed: true, status: "clean" });
  });

  it("accepts only the specifically approved Firebase gRPC dependency findings", () => {
    expect(
      evaluateProductionAudit(createAcceptedAudit(), {
        packages: packageVersions,
      }),
    ).toMatchObject({ passed: true, status: "accepted-exception" });
  });

  it("fails when an unexpected advisory is reported", () => {
    const audit = createAcceptedAudit();
    const grpcAdvisories = audit.vulnerabilities["@grpc/grpc-js"].via;

    if (typeof grpcAdvisories[0] === "object") {
      grpcAdvisories[0].url = "https://github.com/advisories/GHSA-unexpected";
    }

    expect(
      evaluateProductionAudit(audit, { packages: packageVersions }),
    ).toMatchObject({ passed: false });
  });

  it("fails when an affected dependency version changes without review", () => {
    expect(
      evaluateProductionAudit(createAcceptedAudit(), {
        packages: {
          ...packageVersions,
          "node_modules/@grpc/grpc-js": { version: "1.10.0" },
        },
      }),
    ).toMatchObject({ passed: false });
  });

  it("fails when any additional vulnerable package appears", () => {
    const audit = createAcceptedAudit();
    audit.vulnerabilities.someOtherPackage = {
      severity: "moderate",
      nodes: ["node_modules/someOtherPackage"],
      via: [],
    };

    expect(
      evaluateProductionAudit(audit, { packages: packageVersions }),
    ).toMatchObject({ passed: false });
  });

  it("fails when npm audit returns an error without vulnerability data", () => {
    expect(
      evaluateProductionAudit(
        { error: { code: "ENOAUDIT" }, vulnerabilities: {} },
        { packages: {} },
      ),
    ).toMatchObject({ passed: false });
  });
});
