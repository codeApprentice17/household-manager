import { getApps, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  type Auth,
} from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase/app", () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(() => ({ name: "[DEFAULT]" })),
}));

vi.mock("firebase/auth", () => ({
  connectAuthEmulator: vi.fn(),
  getAuth: vi.fn(() => ({ currentUser: null })),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("Firebase initialization", () => {
  it("initializes the demo project and connects Auth to the local emulator in development", async () => {
    const { authentication } = await import("./firebase");

    expect(initializeApp).toHaveBeenCalledExactlyOnceWith({
      apiKey: "demo-api-key",
      authDomain: "localhost",
      projectId: "demo-household-manager",
    });
    expect(getAuth).toHaveBeenCalledExactlyOnceWith({ name: "[DEFAULT]" });
    expect(connectAuthEmulator).toHaveBeenCalledExactlyOnceWith(
      authentication,
      "http://127.0.0.1:9099",
      { disableWarnings: true },
    );
  });

  it("exports the Firebase Auth instance for application composition", async () => {
    const { authentication } = await import("./firebase");
    expect(authentication).toEqual({ currentUser: null } as Auth);
  });

  it("uses the supplied Firebase web app configuration when the Auth emulator is disabled", async () => {
    vi.stubEnv("VITE_FIREBASE_API_KEY", "evaluation-api-key");
    vi.stubEnv(
      "VITE_FIREBASE_AUTH_DOMAIN",
      "expense-tracker-7d9dd.firebaseapp.com",
    );
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "expense-tracker-7d9dd");
    vi.stubEnv("VITE_USE_FIREBASE_EMULATOR", "false");

    const { authentication } = await import("./firebase");

    expect(initializeApp).toHaveBeenCalledExactlyOnceWith({
      apiKey: "evaluation-api-key",
      authDomain: "expense-tracker-7d9dd.firebaseapp.com",
      projectId: "expense-tracker-7d9dd",
    });
    expect(getAuth).toHaveBeenCalledExactlyOnceWith({ name: "[DEFAULT]" });
    expect(connectAuthEmulator).not.toHaveBeenCalled();
    expect(authentication).toEqual({ currentUser: null });
  });
});
