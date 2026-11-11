import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const workflowPath = fileURLToPath(
  new URL("../../.github/workflows/deploy-firebase-hosting.yml", import.meta.url),
);

describe("Firebase Hosting deployment workflow", () => {
  it("runs only for merged pull requests to develop and ignores documentation-only changes", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/pull_request:\s*\n\s+types:\s*\[closed\]/);
    expect(workflow).toMatch(/branches:\s*\n\s+- develop/);
    expect(workflow).toMatch(/paths-ignore:/);
    expect(workflow).toMatch(/'\*\*\/\*.md'/);
    expect(workflow).toMatch(/'docs\/\*\*'/);
    expect(workflow).not.toMatch(/^\s+push:/m);
  });

  it("requires the merged PR's complete successful CI evidence before deployment", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/pull_request\.merged\s*==\s*true/);
    expect(workflow).toContain("Unit tests and static checks");
    expect(workflow).toContain("Firebase emulator integration tests");
    expect(workflow).toContain("Browser workflow tests");
    expect(workflow).toContain("listWorkflowRuns");
    expect(workflow).toContain("listJobsForWorkflowRun");
  });

  it("uses OIDC and limits deployment to Firebase Hosting", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/id-token:\s*write/);
    expect(workflow).toContain("google-github-actions/auth@v2");
    expect(workflow).toContain("workload_identity_provider");
    expect(workflow).toContain("service_account");
    expect(workflow).not.toMatch(/service-account-key|FIREBASE_TOKEN/);
    expect(workflow).toContain("--only hosting");
    expect(workflow).toContain("expense-tracker-7d9dd");
    expect(workflow).toContain(".env.example");
  });

  it("smoke-checks the deployed Household Manager site", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("https://expense-tracker-7d9dd.web.app");
    expect(workflow).toContain("<title>Household Manager</title>");
    expect(workflow).toContain("GITHUB_STEP_SUMMARY");
  });
});
