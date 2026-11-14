import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const workflowPath = fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url));

describe("Pull request integration verification workflow efficiency", () => {
  it("runs emulator integration and browser verification in one shared runner job", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("integration-and-browser:");
    expect(workflow).not.toMatch(/^  emulator-integration:/m);
    expect(workflow).not.toMatch(/^  browser-workflow:/m);
    expect(workflow).toContain("if: github.event_name == 'pull_request'");
    expect(workflow).toContain("name: Firebase emulator and browser verification");
  });

  it("preserves both independent verification commands and reports either failure", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("npm run test:integration");
    expect(workflow).toContain("npm run test:e2e:integration");
    expect(workflow).toContain("id: integration-tests");
    expect(workflow).toContain("id: browser-tests");
    expect(workflow).toContain("continue-on-error: true");
    expect(workflow).toContain("steps.integration-tests.outcome");
    expect(workflow).toContain("steps.browser-tests.outcome");
    expect(workflow).toContain("if: always()");
  });

  it("installs app dependencies and the Firebase CLI once in the shared PR job", () => {
    const workflow = readFileSync(workflowPath, "utf8");
    const integrationJob = workflow.split("  integration-and-browser:")[1] ?? "";

    expect(integrationJob.match(/run: npm ci --no-audit --no-fund/g)).toHaveLength(1);
    expect(
      integrationJob.match(/run: npm ci --prefix tools\/firebase-emulator --no-audit --no-fund/g),
    ).toHaveLength(1);
  });

  it("shares Java and Firebase emulator setup between both test suites", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow.match(/Set up Java for Firebase emulators/g)).toHaveLength(1);
    expect(workflow.match(/Cache Firebase emulator binaries/g)).toHaveLength(1);
    expect(workflow).toContain("~/.cache/firebase/emulators");
  });

  it("caches Playwright browsers and installs Chromium only on a cache miss", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toContain("Cache Playwright browsers");
    expect(workflow).toContain("~/.cache/ms-playwright");
    expect(workflow).toContain("actions/cache@v4");
    expect(workflow).toContain("hashFiles('package-lock.json')");
    expect(workflow).toContain("steps.playwright-cache.outputs.cache-hit != 'true'");
    expect(workflow).toContain("npx playwright install chromium");
  });

  it("keeps linting and formatting tools out of routine CI", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).not.toContain("npm run lint");
    expect(workflow).not.toContain("npm run format:check");

    const packageJson = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    expect(packageJson.scripts).not.toHaveProperty("lint");
    expect(packageJson.scripts).not.toHaveProperty("format");
    expect(packageJson.scripts).not.toHaveProperty("format:check");
    for (const dependency of ["@eslint/js", "eslint", "eslint-plugin-react-hooks", "globals", "prettier", "typescript-eslint"]) {
      expect(packageJson.devDependencies).not.toHaveProperty(dependency);
    }
  });
});
