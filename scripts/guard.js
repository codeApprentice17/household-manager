// Claude Code runs this before a command or an edit (see .claude/settings.json). It makes the app ask the owner
// before a merge or a release, so that approval does not rest on the AI's word. It reads the text of a command,
// so it stops mistakes, not an AI that sets out to get around it.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DEPLOY = /\bfirebase(-tools(@[\w.]+)?)?\s[^]*?\b(hosting:channel:)?deploy\b/;
const ASK = [
  [/\bgh\s+pr\s+merge\b/, "merges a pull request"],
  [/\bgh\s+pr\s+create\b(?![^]*(--base[ =]|-B )develop\b)/, "opens a pull request that may release to main"],
  [/\bgh\s+pr\s+edit\b[^]*(--base[ =]|-B )main\b/, "points a pull request at main"],
  [/\bgh\s+api\b[^]*(merge|dispatches|git\/refs|rulesets)/, "changes the repository through GitHub's API"],
  [/\bgh\s+workflow\s+run\b/, "starts a workflow, which may deploy"],
  [/\bgit\b[^]*\bpush\b[^]*?[\s:+](refs\/heads\/)?main(\s|$)/, "pushes to main"]
];
const SAFEGUARDS = /(^|\/)(\.claude\/settings(\.local)?\.json|scripts\/guard\.js|\.github\/workflows\/[^/]+)$/;

const answer = (decision, reason) => ({ decision, reason });

export function judge(tool, input) {
  if (tool !== "Bash") {
    return SAFEGUARDS.test(input.file_path ?? "") ? answer("ask", "This changes the safeguards on merging and releasing.") : undefined;
  }
  // One command at a time, so that words in different commands are not read together
  const commands = (input.command ?? "").split(/&&|\|\||[;|\n]/).map((part) => part.trim());
  if (commands.some((command) => DEPLOY.test(command))) return answer("deny", "Deployment is done by GitHub Actions, not by hand.");
  for (const command of commands) {
    const found = ASK.find(([pattern]) => pattern.test(command));
    if (found) return answer("ask", `This ${found[1]}. Allow it only if you approve.`);
  }
  return undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { tool_name: tool, tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
  const result = judge(tool, input ?? {});
  if (result) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: result.decision, permissionDecisionReason: result.reason } }));
  }
}
