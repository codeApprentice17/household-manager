import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "vite";

const forbiddenSourcePatterns = [
  { label: "gRPC Node client", pattern: /@grpc\/grpc-js/i },
  { label: "gRPC protocol loader", pattern: /@grpc\/proto-loader/i },
  { label: "Firestore SDK", pattern: /@firebase\/firestore/i },
];

const forbiddenContentPatterns = [
  { label: "gRPC Node client", pattern: /@grpc\/grpc-js/i },
  { label: "gRPC protocol loader", pattern: /@grpc\/proto-loader/i },
];

export function evaluateFirebaseBrowserBundle(sourceMap) {
  const sources = sourceMap.sources ?? [];
  const sourceContent = (sourceMap.sourcesContent ?? []).join("\n");
  const sourcePaths = sources.join("\n");
  const includesFirebaseAuth = sources.some((source) =>
    /@firebase\/auth\//i.test(source),
  );

  if (!includesFirebaseAuth) {
    return {
      passed: false,
      message: "The inspected browser bundle does not contain the Firebase Auth module.",
    };
  }

  const forbiddenModules = [
    ...forbiddenSourcePatterns.filter(({ pattern }) => pattern.test(sourcePaths)),
    ...forbiddenContentPatterns.filter(({ pattern }) => pattern.test(sourceContent)),
  ].map(({ label }) => label);

  if (forbiddenModules.length > 0) {
    return {
      passed: false,
      message:
        "The Firebase Auth browser bundle contains forbidden modules: " +
        forbiddenModules.join(", ") +
        ".",
    };
  }

  return {
    passed: true,
    message:
      "Firebase Auth is present and the browser bundle excludes gRPC Node and Firestore modules.",
  };
}

async function verifyEntryPoint({ name, entry, fileName }) {
  const outputDirectory = mkdtempSync(join(tmpdir(), "household-manager-auth-"));

  try {
    await build({
      configFile: false,
      root: process.cwd(),
      logLevel: "silent",
      build: {
        outDir: outputDirectory,
        emptyOutDir: true,
        sourcemap: true,
        minify: false,
        lib: {
          entry: resolve(entry),
          formats: ["es"],
          fileName,
        },
      },
    });

    const sourceMapFile = readdirSync(outputDirectory).find((file) =>
      file.endsWith(".js.map"),
    );

    if (!sourceMapFile) {
      throw new Error("Vite did not produce the " + name + " source map.");
    }

    const sourceMap = JSON.parse(
      readFileSync(join(outputDirectory, sourceMapFile), "utf8"),
    );
    const result = evaluateFirebaseBrowserBundle(sourceMap);
    const output = result.passed ? console.log : console.error;

    output((result.passed ? "PASS" : "FAIL") + ": " + name + ": " + result.message);

    if (!result.passed) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("FAIL: Could not verify the " + name + " browser bundle.", error);
    process.exitCode = 1;
  } finally {
    rmSync(outputDirectory, { recursive: true, force: true });
  }
}

async function verifyFirebaseBrowserBundle() {
  await verifyEntryPoint({
    name: "Authentication service",
    entry: "src/services/authenticationService.ts",
    fileName: "authenticationService",
  });
  await verifyEntryPoint({
    name: "Firebase initialization",
    entry: "src/initialization/firebase.ts",
    fileName: "firebaseInitialization",
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await verifyFirebaseBrowserBundle();
}
