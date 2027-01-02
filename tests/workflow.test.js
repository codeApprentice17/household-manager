// The merge step is run against a stand-in for the GitHub CLI.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const job = (name) => workflow.match(new RegExp(`^  ${name}:\\n(?:(?:    .*)?\\n)+`, "m"))?.[0] ?? "";
// The shell of the step that merges, without its indentation
const script = () => job("merge").match(/run: \|\n((?: {10}.*\n|\n)+)/)[1].replace(/^ {10}/gm, "");

function merge(t, { base, head, files = "src/a.js" }) {
  const folder = mkdtempSync(path.join(tmpdir(), "merge-"));
  t.after(() => rmSync(folder, { recursive: true }));
  writeFileSync(path.join(folder, "gh"), `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
if (args[1] === "diff") console.log(${JSON.stringify(files)});
else if (args[1] === "merge") fs.writeFileSync("merged", args.join(" "));
else if (args[0] === "workflow") fs.writeFileSync("started", args.join(" "));
`);
  chmodSync(path.join(folder, "gh"), 0o755);
  const result = spawnSync("bash", ["-eo", "pipefail", "-c", script()], { cwd: folder, encoding: "utf8", env: {
    ...process.env, PATH: `${folder}${path.delimiter}${process.env.PATH}`, PR: "7", BASE: base, HEAD: head, TESTED: "tested-sha",
    GITHUB_REPOSITORY: "o/r" } });
  assert.equal(result.status, 0, result.stderr);
  const read = (file) => { try { return readFileSync(path.join(folder, file), "utf8"); } catch { return ""; } };
  return { merged: read("merged"), started: read("started") };
}

const options = { skip: process.platform === "win32" };

test("a feature is squashed into develop, only at the commit that was tested", options, (t) => {
  const { merged, started } = merge(t, { base: "develop", head: "feature/x" });
  assert.match(merged, /--squash/);
  assert.match(merged, /--match-head-commit tested-sha/);
  assert.match(started, /--ref develop -f pr=7/);
});

test("a release, and bringing main back, keep both histories", options, (t) => {
  assert.match(merge(t, { base: "main", head: "develop" }).merged, /--merge/);
  assert.match(merge(t, { base: "develop", head: "main" }).merged, /--merge/);
});

test("a change to the workflows is left for the owner", options, (t) => {
  const { merged, started } = merge(t, { base: "develop", head: "feature/x", files: "src/a.js\n.github/workflows/ci.yml" });
  assert.equal(merged, "");
  assert.equal(started, "");
});

test("only develop goes into main, and nothing from a fork", () => {
  assert.match(job("merge"), /github\.base_ref == 'develop' \|\| \(github\.base_ref == 'main' && github\.head_ref == 'develop'\)/);
  assert.match(job("merge"), /head\.repo\.full_name == github\.repository/);
});

test("the jobs that hold a key or can write run nothing from the repository", () => {
  for (const name of ["merge", "preview", "production"]) {
    assert.ok(job(name), name);
    assert.doesNotMatch(job(name), /npm (ci|install|run|test)|node scripts/, name);
  }
  for (const name of ["preview", "production"]) {
    assert.match(job(name), /predeploy/, `${name} refuses deploy hooks`);
    assert.match(job(name), /persist-credentials: false/, name);
    assert.match(job(name), /needs: test\n/, name);
  }
  assert.doesNotMatch(job("test"), /secrets\.|: write/);
});

test("a push to main neither tests nor deploys by itself", () => {
  assert.match(workflow, /push:\n {4}branches: \[develop\]/);
  for (const name of ["preview", "production"]) assert.match(job(name), /if: github\.event_name == 'workflow_dispatch'/, name);
});
