import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const readRepositoryFile = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("Risk-based verification policy", () => {
  it("runs routine push CI only on develop while retaining PR verification for develop and main", () => {
    const workflow = readRepositoryFile("../../.github/workflows/ci.yml");

    expect(workflow).toMatch(/on:\s*\n\s+push:\s*\n\s+branches:\s*\n\s+- develop/);
    expect(workflow).not.toMatch(/on:\s*\n\s+push:\s*\n\s+workflow_dispatch:/);
    expect(workflow).toMatch(/pull_request:\s*\n\s+branches:\s*\n\s+- develop\s*\n\s+- main/);
  });

  it("documents the develop-only push trigger and PR-based main verification", () => {
    const readme = readRepositoryFile("../../README.md");
    const projectContext = readRepositoryFile("../../PROJECT-CONTEXT.md");
    const readinessPlan = readRepositoryFile("../../docs/v1-readiness-and-first-slice-plan.md");

    for (const document of [readme, projectContext, readinessPlan]) {
      expect(document).toContain("pushes to `develop`");
      expect(document).toContain("PRs targeting `develop` or `main`");
      expect(document).not.toContain("routine CI runs on every branch push");
    }
  });

  it("keeps the project context's CI policy singular and consistent with the current workflow", () => {
    const projectContext = readRepositoryFile("../../PROJECT-CONTEXT.md");

    expect(projectContext.match(/^## Verification and acceptance boundaries$/gm)).toHaveLength(1);
    expect(projectContext).not.toMatch(/^## Testing and CI policy$/gm);
    expect(projectContext).not.toContain("on every branch push");
    expect(projectContext).not.toContain("Routine branch-push CI runs unit/component tests");
    expect(projectContext).not.toContain("The repository test contracts are being updated before the workflow configuration.");
    expect(projectContext).not.toMatch(/^ routine push CI will run/m);
  });

  it("runs E2E only for PRs and caches browser/emulator downloads", () => {
    const workflow = readRepositoryFile("../../.github/workflows/ci.yml");

    expect(workflow).toContain("unit-static-e2e:");
    expect(workflow).not.toContain("emulator-integration:");
    expect(workflow).not.toContain("browser-workflow:");
    expect(workflow).toContain("if: github.event_name == 'pull_request'");
    expect(workflow).toContain("npm run test:e2e:integration");
    expect(workflow).toContain("npx playwright install --with-deps chromium");
    expect(workflow).toContain("Cache Playwright Chromium");
    expect(workflow).toContain("Cache Firebase emulator binaries");
  });

  it("requires only routine CI evidence before automatic production deployment", () => {
    const workflow = readRepositoryFile("../../.github/workflows/deploy-firebase-hosting.yml");

    expect(workflow).toContain("'Unit, static, and PR E2E verification'");
    expect(workflow).not.toContain("'Firebase emulator integration tests'");
    expect(workflow).not.toContain("'Browser workflow tests'");
    expect(workflow).toContain("latestRun.status !== 'completed'");
    expect(workflow).toContain("latestRun.conclusion !== 'success'");
  });

  it("keeps the V1 readiness plan aligned with risk-based E2E verification", () => {
    const plan = readRepositoryFile("../../docs/v1-readiness-and-first-slice-plan.md");

    expect(plan).toContain("GitHub Actions on PRs targeting `develop` or `main`");
    expect(plan).not.toContain("not part of routine GitHub Actions CI");
  });

  it("documents the critical user journeys and the real boundaries verified by E2E", () => {
    const readme = readRepositoryFile("../../README.md");

    expect(readme).toContain("## End-to-end user journeys");
    expect(readme).toMatch(/register.{0,120}purchase/i);
    expect(readme).toMatch(/second account.{0,160}(isolat|own purchase)/i);
    expect(readme).toMatch(/sign(?:ing)? back in.{0,160}(persist|history)/i);
    expect(readme).toMatch(/edit.{0,100}cancel.{0,100}delete/i);
    expect(readme).toMatch(/Firebase Auth and Firestore emulators/i);
    expect(readme).toMatch(/does not (prove|verify|establish)/i);
  });
});
