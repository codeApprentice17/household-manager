// The prompt before an AI merges, releases or deploys
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { judge } from "../scripts/guard.js";

const bash = (command) => judge("Bash", { command })?.decision;

test("a release or a merge asks the owner first", () => {
  for (const command of [
    "gh pr create --base main --head develop", "gh pr create --head develop -B main", "gh pr create --fill",
    "gh pr merge 12 --squash", "git push origin main", "git push origin HEAD:main", "git push -f origin develop:refs/heads/main",
    "gh api repos/o/r/pulls/3/merge -X PUT", "gh workflow run CI", "cd app && gh pr merge 3"
  ]) assert.equal(bash(command), "ask", command);
});

test("deploying by hand is refused", () => {
  for (const command of ["firebase deploy", "npx -y firebase-tools@16.0.1 deploy --only hosting", "firebase hosting:channel:deploy x",
    "npm test && firebase --project p deploy"]) assert.equal(bash(command), "deny", command);
});

test("ordinary work is left alone", () => {
  for (const command of ["npm test", "git push -u origin feature/main-menu", "git push origin feature/x",
    "gh pr create --base develop --fill", "gh pr view 3", "npm run test:rules", "git log main"]) assert.equal(bash(command), undefined, command);
});

test("changing the safeguards asks first", () => {
  for (const file of ["/p/.claude/settings.json", "/p/scripts/guard.js", "/p/.github/workflows/ci.yml"]) {
    assert.equal(judge("Edit", { file_path: file })?.decision, "ask", file);
    assert.equal(judge("Write", { file_path: file })?.decision, "ask", file);
  }
  assert.equal(judge("Edit", { file_path: "/p/src/app/config.js" }), undefined);
});

test("as a hook it answers in the form Claude Code reads", () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/guard.js", import.meta.url))],
    { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "gh pr merge 1" } }), encoding: "utf8" });
  const { hookSpecificOutput } = JSON.parse(output);
  assert.equal(hookSpecificOutput.hookEventName, "PreToolUse");
  assert.equal(hookSpecificOutput.permissionDecision, "ask");
});
