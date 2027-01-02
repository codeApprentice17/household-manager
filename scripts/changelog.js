// Records what a person will notice in a change, and gives the release its number:
//   npm run changelog -- --kind feature --page pantry "You can now sort the pantry."
// The number is worked out from what main has, so running it again before a release adds to the same version.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { compare } from "../src/ui/news.js";

const KINDS = ["major", "feature", "fix"];
const FILE = "src/data/changelog.js";

function bump(version, kind) {
  const [major, minor, patch] = version.split(".").map(Number);
  if (kind === "major") return `${major + 1}.0.0`;
  return kind === "feature" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

// "released" is the version on main, or null when main has none yet
export function addNote(log, released, { kind, page, text }) {
  if (!KINDS.includes(kind)) throw new Error(`The kind is one of: ${KINDS.join(", ")}.`);
  if (!text?.trim()) throw new Error("Say what the person will notice.");
  const note = page ? { text: text.trim(), page } : { text: text.trim() };
  const [top, ...older] = log;
  if (released && compare(top.version, released) <= 0) return [{ version: bump(released, kind), notes: [note] }, ...log];
  const raised = released ? bump(released, kind) : top.version;
  return [{ version: compare(raised, top.version) > 0 ? raised : top.version, notes: [...top.notes, note] }, ...older];
}

// The entries are written as JSON, so that they can be read back from any version of the file
const parse = (source) => JSON.parse(source.slice(source.indexOf("["), source.lastIndexOf("]") + 1));
export const write = (source, log) =>
  `${source.slice(0, source.indexOf("export const CHANGELOG"))}export const CHANGELOG = ${JSON.stringify(log, null, 2)};\n`;

// Keeps the package and the offline copy on the same number
export function stamp(root, version) {
  const edit = (file, change) => {
    const url = new URL(file, root);
    if (existsSync(url)) writeFileSync(url, change(readFileSync(url, "utf8")));
  };
  const json = (file, change) => edit(file, (text) => {
    const data = JSON.parse(text);
    change(data);
    return `${JSON.stringify(data, null, 2)}\n`;
  });
  json("package.json", (data) => (data.version = version));
  json("package-lock.json", (data) => {
    data.version = version;
    if (data.packages?.[""]) data.packages[""].version = version;
  });
  edit("sw.js", (text) => text.replace(/const CACHE = .*;/, () => `const CACHE = "shopping-list-${version}";`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({ options: { kind: { type: "string" }, page: { type: "string" } }, allowPositionals: true });
  const root = new URL("../", import.meta.url);
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe", timeout: 30000 });
  let released = null;
  try {
    git("fetch", "--quiet", "origin", "main");
  } catch {
    console.warn("Could not reach origin; using the copy of main already here.");
  }
  try {
    released = parse(git("show", `origin/main:${FILE}`))[0].version;
  } catch {
    console.warn("main has no changelog yet, so this goes into the current version.");
  }
  try {
    const url = new URL(FILE, root);
    const source = readFileSync(url, "utf8");
    const log = addNote(parse(source), released, { kind: values.kind, page: values.page, text: positionals.join(" ") });
    writeFileSync(url, write(source, log));
    stamp(root, log[0].version);
    console.log(`Version ${log[0].version}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
