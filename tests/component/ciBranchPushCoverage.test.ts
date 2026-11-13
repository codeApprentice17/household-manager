import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const workflowPath = fileURLToPath(
  new URL("../../.github/workflows/ci.yml", import.meta.url),
);

describe("CI branch push coverage", () => {
  it("runs routine unit and static verification on pushes to every branch", () => {
    const workflow = readFileSync(workflowPath, "utf8");

    expect(workflow).toMatch(
      /push:\s*\n\s+branches:\s*\n\s+- ['"]?\*\*['"]?/,
    );
    expect(workflow).toContain("name: Unit tests and static checks");
  });
});
