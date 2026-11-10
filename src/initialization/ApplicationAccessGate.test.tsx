// @vitest-environment jsdom

import type { Auth, User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { AuthenticationStateProvider } from "../state/AuthenticationState";

vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>();
  return { ...actual, onAuthStateChanged: vi.fn() };
});

const authentication = {} as Auth;
const user = { uid: "user-123", email: "owner@example.com" } as User;
let emitAuthenticationState: ((user: User | null) => void) | undefined;

afterEach(cleanup);

beforeEach(() => {
  emitAuthenticationState = undefined;
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, nextOrObserver) => {
    emitAuthenticationState =
      typeof nextOrObserver === "function"
        ? nextOrObserver
        : nextOrObserver.next;
    return vi.fn();
  });
});

function renderAccessGate() {
  return render(
    <AuthenticationStateProvider authentication={authentication}>
      <ApplicationAccessGate
        authenticationScreen={<h1>Sign in or register</h1>}
        authenticatedScreen={<h1>Purchases</h1>}
      />
    </AuthenticationStateProvider>,
  );
}

describe("application access gate", () => {
  it("shows a loading state while Firebase resolves authentication", () => {
    renderAccessGate();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("heading", { name: "Sign in or register" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Purchases" })).toBeNull();
  });

  it("shows the authentication screen for an unauthenticated user", () => {
    renderAccessGate();
    act(() => emitAuthenticationState?.(null));
    expect(
      screen.getByRole("heading", { name: "Sign in or register" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Purchases" })).toBeNull();
  });

  it("shows the purchase screen for an authenticated user", () => {
    renderAccessGate();
    act(() => emitAuthenticationState?.(user));
    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Sign in or register" }),
    ).toBeNull();
  });

  it("returns to the authentication screen when the user signs out", () => {
    renderAccessGate();
    act(() => emitAuthenticationState?.(user));
    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
    act(() => emitAuthenticationState?.(null));
    expect(
      screen.getByRole("heading", { name: "Sign in or register" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Purchases" })).toBeNull();
  });
});
