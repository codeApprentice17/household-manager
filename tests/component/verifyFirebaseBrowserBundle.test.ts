import { describe, expect, it } from "vitest";

import { evaluateFirebaseBrowserBundle } from "../../scripts/verifyFirebaseBrowserBundle.mjs";

describe("Firebase authentication browser bundle policy", () => {
  it("passes when the bundle includes Firebase Auth without Node transports", () => {
    expect(
      evaluateFirebaseBrowserBundle({
        sources: ["node_modules/@firebase/auth/dist/esm/index.js"],
        sourcesContent: ["export function signInWithEmailAndPassword() {}"],
      }),
    ).toMatchObject({ passed: true });
  });

  it("fails when the bundle includes the gRPC Node client", () => {
    expect(
      evaluateFirebaseBrowserBundle({
        sources: [
          "node_modules/@firebase/auth/dist/esm/index.js",
          "node_modules/@grpc/grpc-js/build/src/index.js",
        ],
        sourcesContent: [],
      }),
    ).toMatchObject({ passed: false });
  });

  it("fails when the bundle includes Firestore modules", () => {
    expect(
      evaluateFirebaseBrowserBundle({
        sources: [
          "node_modules/@firebase/auth/dist/esm/index.js",
          "node_modules/@firebase/firestore/dist/index.js",
        ],
        sourcesContent: [],
      }),
    ).toMatchObject({ passed: false });
  });

  it("fails when the bundle does not contain Firebase Auth", () => {
    expect(
      evaluateFirebaseBrowserBundle({
        sources: ["src/services/authenticationService.ts"],
        sourcesContent: ["export function registerAccount() {}"],
      }),
    ).toMatchObject({ passed: false });
  });
});
