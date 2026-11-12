import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const workflowPath = fileURLToPath(
  new URL("../../.github/workflows/deploy-firebase-hosting.yml", import.meta.url),
);

describe("Firebase Hosting deployment workflow", () => {
  it("installs Chromium without invoking the runner's OS package manager", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    );

    expect(workflow).toContain("npx playwright install chromium");
    expect(workflow).not.toContain("playwright install --with-deps");
  });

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

  it("uses OIDC and limits deployment to Firebase Hosting and Firestore rules", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/id-token:\s*write/);
    expect(workflow).toContain("google-github-actions/auth@v3");
    expect(workflow).toContain("workload_identity_provider");
    expect(workflow).toContain("actions/checkout@v7");
    expect(workflow).toContain("service_account");
    expect(workflow).not.toMatch(/service-account-key|FIREBASE_TOKEN/);
    expect(workflow).toContain("--only hosting,firestore:rules");
    expect(workflow).toContain("Deploy Firebase Hosting and Firestore rules");
    expect(workflow).toContain("expense-tracker-7d9dd");
    expect(workflow).toContain(".env.example");
  });

  it("smoke-checks the deployed Household Manager site", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("https://householdmanager.web.app");
    expect(workflow).not.toContain("https://expense-tracker-7d9dd.web.app");
    expect(workflow).toContain("<title>Household Manager</title>");
    expect(workflow).toContain("GITHUB_STEP_SUMMARY");
  });
});

describe("GitHub OIDC setup script", () => {
  it("restricts federation to this repository's develop branch", () => {
    const script = readFileSync(
      fileURLToPath(new URL("../../scripts/configure-github-oidc.sh", import.meta.url)),
      "utf8",
    );

    expect(script).toContain("attribute.repository_id == '${REPOSITORY_ID}'");
    expect(script).toContain("attribute.repository_owner_id == '${REPOSITORY_OWNER_ID}'");
    expect(script).toContain("attribute.ref == 'refs/heads/develop'");
    expect(script).toContain("attribute.event_name == 'pull_request'");
    expect(script).toContain("attribute.workflow_ref == 'codeApprentice17/household-manager/.github/workflows/deploy-firebase-hosting.yml@refs/heads/develop'");
    expect(script).toContain("attribute.repository_id/${REPOSITORY_ID}");
    expect(script).toContain("roles/iam.workloadIdentityUser");
  });

  it("grants only the Hosting and Firebase Rules deployment permissions without broad project roles or keys", () => {
    const script = readFileSync(
      fileURLToPath(new URL("../../scripts/configure-github-oidc.sh", import.meta.url)),
      "utf8",
    );

    expect(script).toContain("iam.googleapis.com");
    expect(script).toContain("cloudresourcemanager.googleapis.com");
    expect(script).toContain("iamcredentials.googleapis.com");
    expect(script).toContain("sts.googleapis.com");
    expect(script).toContain("firebasehosting.googleapis.com");
    expect(script).toContain("firebaserules.googleapis.com");
    expect(script).toContain("roles/firebasehosting.admin");
    expect(script).toContain("roles/firebaserules.admin");
    expect(script).toContain("roles/serviceusage.serviceUsageConsumer");
    expect(script).not.toContain("roles/editor");
    expect(script).not.toContain("service-account-key");
    expect(script).toContain("GCP_WORKLOAD_IDENTITY_PROVIDER");
    expect(script).toContain("GCP_SERVICE_ACCOUNT");
  });
});

describe("Firebase Hosting site selection", () => {
  it("binds the app to the householdmanager Hosting site", () => {
    const firebaseConfig = JSON.parse(
      readFileSync(fileURLToPath(new URL("../../firebase.json", import.meta.url)), "utf8"),
    ) as { hosting?: { site?: string } };

    expect(firebaseConfig.hosting?.site).toBe("householdmanager");
  });
});

describe("Deployment documentation and generated credentials", () => {
  it("documents the approved automatic evaluation release without contradicting its authorization", () => {
    const readme = readFileSync(
      fileURLToPath(new URL("../../README.md", import.meta.url)),
      "utf8",
    );

    expect(readme).toContain("approved automatic evaluation deployment");
    expect(readme).not.toContain("No deployment has been authorized");
    expect(readme).toMatch(/documentation-only PRs are ignored/i);
    expect(readme).toContain("https://householdmanager.web.app");
    expect(readme).toContain("Firestore Security Rules");
    expect(readme).toContain("roles/firebaserules.admin");
    expect(readme).toContain("firestore:rules");
  });

  it("ignores the temporary credentials file created by Google authentication", () => {
    const gitignore = readFileSync(
      fileURLToPath(new URL("../../.gitignore", import.meta.url)),
      "utf8",
    );

    expect(gitignore).toContain("gha-creds-*.json");
  });
});

describe("Fail-closed CI evidence selection", () => {
  it("rejects deployment if the newest CI run is not completed successfully", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/deploy-firebase-hosting.yml", import.meta.url)),
      "utf8",
    );

    expect(workflow).toContain("const latestRun = runs.workflow_runs");
    expect(workflow).toContain("latestRun.status !== 'completed'");
    expect(workflow).toContain("latestRun.conclusion !== 'success'");
    expect(workflow).not.toContain("successfulRuns");
  });
});
