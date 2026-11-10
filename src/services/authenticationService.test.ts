import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
  type UserCredential,
} from "firebase/auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  registerAccount,
  signIn,
  signOut,
} from "./authenticationService";

vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

const authentication = {} as Auth;
const email = "household@example.com";
const password = "ValidPassword123!";
const userCredential = { user: { uid: "user-123", email } } as UserCredential;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("authentication service", () => {
  it("registers an account with the supplied email and password", async () => {
    vi.mocked(createUserWithEmailAndPassword).mockResolvedValue(userCredential);

    await expect(registerAccount(authentication, email, password)).resolves.toBe(
      userCredential,
    );

    expect(createUserWithEmailAndPassword).toHaveBeenCalledExactlyOnceWith(
      authentication,
      email,
      password,
    );
  });

  it("signs in with the supplied email and password", async () => {
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue(userCredential);

    await expect(signIn(authentication, email, password)).resolves.toBe(
      userCredential,
    );

    expect(signInWithEmailAndPassword).toHaveBeenCalledExactlyOnceWith(
      authentication,
      email,
      password,
    );
  });

  it("signs out the current user", async () => {
    vi.mocked(firebaseSignOut).mockResolvedValue(undefined);

    await expect(signOut(authentication)).resolves.toBeUndefined();

    expect(firebaseSignOut).toHaveBeenCalledExactlyOnceWith(authentication);
  });
});
