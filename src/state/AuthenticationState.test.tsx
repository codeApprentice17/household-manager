// @vitest-environment jsdom

import type { Auth, User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AuthenticationStateProvider,
  useAuthenticationState,
} from "./AuthenticationState";

vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>();
  return { ...actual, onAuthStateChanged: vi.fn() };
});

const authentication = {} as Auth;
const user = { uid: "user-123", email: "owner@example.com" } as User;
let emitAuthenticationState: ((user: User | null) => void) | undefined;
const unsubscribe = vi.fn();

function AuthenticationStateOutput() {
  const state = useAuthenticationState();
  return (
    <div>
      <span data-testid="status">{state.status}</span>
      {state.status === "authenticated" && (
        <span data-testid="user-id">{state.user.uid}</span>
      )}
    </div>
  );
}

afterEach(cleanup);

beforeEach(() => {
  emitAuthenticationState = undefined;
  unsubscribe.mockClear();
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, nextOrObserver) => {
    emitAuthenticationState =
      typeof nextOrObserver === "function"
        ? nextOrObserver
        : nextOrObserver.next;
    return unsubscribe;
  });
});

describe("authentication state manager", () => {
  it("starts in loading while Firebase resolves the current session", () => {
    render(
      <AuthenticationStateProvider authentication={authentication}>
        <AuthenticationStateOutput />
      </AuthenticationStateProvider>,
    );
    expect(screen.getByTestId("status")).toHaveTextContent("loading");
  });

  it("becomes authenticated when Firebase reports a signed-in user", () => {
    render(
      <AuthenticationStateProvider authentication={authentication}>
        <AuthenticationStateOutput />
      </AuthenticationStateProvider>,
    );
    act(() => emitAuthenticationState?.(user));
    expect(screen.getByTestId("status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("user-id")).toHaveTextContent("user-123");
  });

  it("becomes unauthenticated when Firebase reports no current user", () => {
    render(
      <AuthenticationStateProvider authentication={authentication}>
        <AuthenticationStateOutput />
      </AuthenticationStateProvider>,
    );
    act(() => emitAuthenticationState?.(null));
    expect(screen.getByTestId("status")).toHaveTextContent("unauthenticated");
  });

  it("unsubscribes from Firebase authentication updates when unmounted", () => {
    const { unmount } = render(
      <AuthenticationStateProvider authentication={authentication}>
        <AuthenticationStateOutput />
      </AuthenticationStateProvider>,
    );
    unmount();
    expect(unsubscribe).toHaveBeenCalledExactlyOnceWith();
  });

  it("requires consumers to be inside the authentication state provider", () => {
    expect(() => render(<AuthenticationStateOutput />)).toThrow(
      "useAuthenticationState must be used within AuthenticationStateProvider.",
    );
  });
});
