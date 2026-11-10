import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase/app", () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(() => ({ name: "[DEFAULT]" })),
}));

vi.mock("firebase/auth", () => ({
  connectAuthEmulator: vi.fn(),
  getAuth: vi.fn(() => ({ currentUser: null })),
}));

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
});
