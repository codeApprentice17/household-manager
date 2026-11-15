// @vitest-environment jsdom

import type { Auth, User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { resolveHousehold } from "../services/householdAccess";

vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>();
  return { ...actual, onAuthStateChanged: vi.fn() };
});

vi.mock("./firebase", () => ({
  authentication: {},
}));

vi.mock("../services/householdAccess", () => ({
  resolveHousehold: vi.fn(),
  HouseholdAccessError: class HouseholdAccessError extends Error {},
  HouseholdInvitationEmailNotVerifiedError: class HouseholdInvitationEmailNotVerifiedError extends Error {},
}));

vi.mock("../screens/authentication/AuthenticationPage", () => ({
  AuthenticationPage: () => <h1>Sign in or register</h1>,
}));

vi.mock("../screens/purchases/PurchasePage", () => ({
  PurchasePage: () => <h1>Purchases</h1>,
}));

const authentication = {} as Auth;
const user = {
  uid: "owner-123",
  email: "owner@example.com",
  getIdToken: vi.fn().mockResolvedValue("test-id-token"),
} as unknown as User;
let emitAuthenticationState: ((user: User | null) => void) | undefined;

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  emitAuthenticationState = undefined;
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, nextOrObserver) => {
    emitAuthenticationState =
      typeof nextOrObserver === "function"
        ? nextOrObserver
        : nextOrObserver.next;
    return vi.fn();
  });
});

describe("App household access integration", () => {
  it("does not render purchases until the authenticated user's household is resolved", async () => {
    let completeHouseholdResolution:
      | ((value: { householdId: string; ownerUid: string; role: "owner" }) => void)
      | undefined;
    vi.mocked(resolveHousehold).mockImplementation(
      () =>
        new Promise((resolve) => {
          completeHouseholdResolution = resolve;
        }),
    );

    render(<App authentication={authentication} />);

    act(() => emitAuthenticationState?.(user));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Preparing your household",
    );
    expect(screen.queryByRole("heading", { name: "Purchases" })).not.toBeInTheDocument();

    await act(async () => {
      completeHouseholdResolution?.({
        householdId: "household-123",
        ownerUid: "owner-123",
        role: "owner",
      });
    });

    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
    expect(resolveHousehold).toHaveBeenCalledExactlyOnceWith(user);
  });
});
