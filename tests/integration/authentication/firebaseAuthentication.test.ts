// @vitest-environment jsdom

import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  initializeAuth,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const projectId = "demo-household-manager";
const authEmulatorUrl = "http://127.0.0.1:9099";
const testEmail = "household-manager-auth@example.com";
const testSecret = "EmulatorTestValue123!";

const firebaseConfig = {
  apiKey: "demo-api-key",
  authDomain: "localhost",
  projectId,
};

let app: FirebaseApp | undefined;

function createTestAuthentication(appName: string): Auth {
  app = initializeApp(firebaseConfig, appName);

  const authentication = initializeAuth(app, {
    persistence: browserLocalPersistence,
  });

  connectAuthEmulator(authentication, authEmulatorUrl, {
    disableWarnings: true,
  });

  return authentication;
}

async function clearAuthenticationEmulator(): Promise<void> {
  const response = await fetch(
    `${authEmulatorUrl}/emulator/v1/projects/${projectId}/accounts`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw new Error(
      `Could not clear Authentication emulator accounts: ${response.status}`,
    );
  }
}

beforeEach(async () => {
  localStorage.clear();
  await clearAuthenticationEmulator();
});

afterEach(async () => {
  if (app) {
    await deleteApp(app);
    app = undefined;
  }

  localStorage.clear();
});

describe("Firebase Authentication emulator integration", () => {
  it("registers an email-and-password account and signs the user in", async () => {
    const authentication = createTestAuthentication("registration-test");

    const credential = await createUserWithEmailAndPassword(
      authentication,
      testEmail,
      testSecret,
    );

    expect(credential.user.email).toBe(testEmail);
    expect(authentication.currentUser?.uid).toBe(credential.user.uid);
  });

  it("signs in an existing account with valid credentials", async () => {
    const authentication = createTestAuthentication("sign-in-test");

    await createUserWithEmailAndPassword(
      authentication,
      testEmail,
      testSecret,
    );

    await signOut(authentication);

    const credential = await signInWithEmailAndPassword(
      authentication,
      testEmail,
      testSecret,
    );

    expect(credential.user.email).toBe(testEmail);
    expect(authentication.currentUser?.uid).toBe(credential.user.uid);
  });

  it("ends the authenticated session when the user signs out", async () => {
    const authentication = createTestAuthentication("sign-out-test");

    await createUserWithEmailAndPassword(
      authentication,
      testEmail,
      testSecret,
    );

    await signOut(authentication);

    expect(authentication.currentUser).toBeNull();
  });

  it("restores the signed-in user from local persistence after reinitialization", async () => {
    const firstAuthentication = createTestAuthentication(
      "session-restoration-test",
    );

    const credential = await createUserWithEmailAndPassword(
      firstAuthentication,
      testEmail,
      testSecret,
    );
    const userId = credential.user.uid;

    await deleteApp(app!);
    app = undefined;

    const restoredAuthentication = createTestAuthentication(
      "session-restoration-test",
    );

    await restoredAuthentication.authStateReady();

    expect(restoredAuthentication.currentUser?.uid).toBe(userId);
    expect(restoredAuthentication.currentUser?.email).toBe(testEmail);
  });
});
