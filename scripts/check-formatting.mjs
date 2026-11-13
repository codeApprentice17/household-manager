import { execFileSync } from "node:child_process";
import process from "node:process";

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const base = process.env.QUALITY_BASE_SHA;
const changed =
  base && !/^0+$/.test(base)
    ? git(["diff", "--name-only", "--diff-filter=ACMR", `${base}...HEAD`])
        .split("\n")
        .filter(Boolean)
    : [
        ...git(["diff", "--name-only", "--diff-filter=ACMR", "HEAD"]).split("\n"),
        ...git(["diff", "--cached", "--name-only", "--diff-filter=ACMR"]).split("\n"),
        ...git(["ls-files", "--others", "--exclude-standard"]).split("\n"),
      ].filter(Boolean);

const relevant = [...new Set(changed)].filter((file) => {
  const sourceArea = /^(src|tests|scripts)\//.test(file);
  const sourceExtension = /\.(?:ts|tsx|js|mjs|cjs)$/.test(file);
  const rootConfig = /^(?:eslint\.config\.(?:mjs|js)|[^/]+\.config\.(?:ts|mts|js|mjs))$/.test(file);
  return sourceExtension && (sourceArea || rootConfig);
});

if (relevant.length === 0) {
  process.stdout.write(
    "No changed application, test, script, or config source files to format-check.\n",
  );
  process.exit(0);
}

execFileSync(process.execPath, ["node_modules/prettier/bin/prettier.cjs", "--check", ...relevant], {
  stdio: "inherit",
});
