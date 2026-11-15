import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const workflowPath = fileURLToPath(
  new URL("../../.github/workflows/deploy-firebase-hosting.yml", import.meta.url),
);

describe("Firebase Hosting deployment workflow", () => {
  it("limits Playwright browser installation to PR verification", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    );

    expect(workflow).toMatch(/- name: Install Playwright Chromium and system dependencies\s+if: github.event_name == 'pull_request'/);
    expect(workflow).toContain("npx playwright install --with-deps chromium");
  });

  it("does not start a production deployment for documentation-only commits", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/paths-ignore:\s*\n\s+- '\*\*\.md'\s*\n\s+- 'docs\/\*\*'/);
  });

  it("deploys production only when a commit reaches main", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(/push:\s*\n\s+branches:\s*\n\s+- main/);
    expect(workflow).not.toMatch(/^\s+pull_request:/m);
    expect(workflow).not.toMatch(/^\s+- develop$/m);
  });

  it("requires a merged PR to main and successful routine CI evidence for its exact head", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("listPullRequestsAssociatedWithCommit");
    expect(workflow).toContain("candidate.base.ref === 'main'");
    expect(workflow).toContain("candidate.merge_commit_sha === context.sha");
    expect(workflow).toContain("candidate.merged_at");
    expect(workflow).toContain("pullRequest.head.sha");
    expect(workflow).toContain("Unit, static, and PR E2E verification");
    expect(workflow).not.toContain("Firebase emulator integration tests");
    expect(workflow).not.toContain("Browser workflow tests");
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
  it("restricts federation to this repository's production deployment on main", () => {
    const script = readFileSync(
      fileURLToPath(new URL("../../scripts/configure-github-oidc.sh", import.meta.url)),
      "utf8",
    );

    expect(script).toContain("attribute.repository_id == '${REPOSITORY_ID}'");
    expect(script).toContain("attribute.repository_owner_id == '${REPOSITORY_OWNER_ID}'");
    expect(script).toContain("attribute.ref == 'refs/heads/main'");
    expect(script).toContain("attribute.event_name == 'push'");
    expect(script).toContain("attribute.workflow_ref == 'codeApprentice17/household-manager/.github/workflows/deploy-firebase-hosting.yml@refs/heads/main'");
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

describe("Pull request verification coverage", () => {
  it("avoids duplicate main-push CI while retaining the production promotion evidence gate", () => {
    const ciWorkflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    );
    const deploymentWorkflow = readFileSync(workflowPath, "utf8");

    expect(ciWorkflow).toMatch(/on:\s*\n\s+push:\s*\n\s+branches:\s*\n\s+- develop/);
    expect(ciWorkflow).not.toMatch(/on:\s*\n\s+push:\s*\n\s+workflow_dispatch:/);
    expect(deploymentWorkflow).toContain("pullRequest.head.sha");
    expect(deploymentWorkflow).toContain("latestRun.conclusion !== 'success'");
    expect(deploymentWorkflow).toContain("Deploy production Hosting and Firestore Rules");
  });

  it("runs unit/static and E2E verification for PRs targeting develop and main", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    );

    expect(workflow).toMatch(/pull_request:\s*\n\s+branches:\s*\n\s+- develop\s*\n\s+- main/);
    expect(workflow).toContain("Run unit and component tests");
    expect(workflow).toContain("unit-static-e2e:");
    expect(workflow).toContain("Run E2E journeys against Firebase emulators");
    expect(workflow).toContain("npm run test:e2e:integration");
    expect(workflow).toContain("if: github.event_name == 'pull_request'");
    expect(workflow).toContain("Cache Playwright Chromium");
    expect(workflow).toContain("Cache Firebase emulator binaries");
    expect(workflow).toContain("types:");
    expect(workflow).toContain("- opened");
    expect(workflow).toContain("- synchronize");
    expect(workflow).toContain("- reopened");
    expect(workflow).toContain("- ready_for_review");
    expect(workflow).not.toContain("emulator-integration:");
    expect(workflow).not.toContain("browser-workflow:");
  });

  it("keeps optional standalone integration tests manual and outside normal push/PR CI", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url)),
      "utf8",
    );

    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("optional-integration:");
    expect(workflow).toContain("if: github.event_name == 'workflow_dispatch'");
    expect(workflow).toContain("npm run test:integration");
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
  it("documents the approved automatic production release without contradicting its authorization", () => {
    const readme = readFileSync(
      fileURLToPath(new URL("../../README.md", import.meta.url)),
      "utf8",
    );

    expect(readme).toContain("approved automatic production deployment");
    expect(readme).not.toContain("No deployment has been authorized");
    expect(readme).toMatch(/promotion PR reaches `main`/i);
    expect(readme).toMatch(/production deployment/i);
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
