// @vitest-environment jsdom

import { StrictMode } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HouseholdAccessProvider,
  useHouseholdAccess,
} from "./HouseholdAccessState";
import { useAuthenticationState } from "./AuthenticationState";
import type { HouseholdContext } from "../models/Household";
import { resolveHousehold } from "../services/householdAccess";

vi.mock("./AuthenticationState", () => ({
  useAuthenticationState: vi.fn(),
}));

vi.mock("../services/householdAccess", () => ({
  resolveHousehold: vi.fn(),
  HouseholdAccessError: class HouseholdAccessError extends Error {},
  HouseholdInvitationEmailNotVerifiedError: class HouseholdInvitationEmailNotVerifiedError extends Error {},
}));

const getIdToken = vi.fn().mockResolvedValue("test-id-token");
const owner = {
  uid: "owner-123",
  email: "owner@example.com",
  getIdToken,
} as unknown as User;
const household: HouseholdContext = {
  householdId: "household-123",
  ownerUid: "owner-123",
  role: "owner",
};

function Consumer() {
  const { state, retry } = useHouseholdAccess();

  return (
    <section>
      <output data-testid="state">{state.status}</output>
      {state.status === "ready" && (
        <output data-testid="household">{state.household.ownerUid}</output>
      )}
      {state.status === "error" && (
        <output data-testid="error">{state.message}</output>
      )}
      <button onClick={retry} type="button">Retry household access</button>
    </section>
  );
}

function renderProvider() {
  return render(
    <HouseholdAccessProvider>
      <Consumer />
    </HouseholdAccessProvider>,
  );
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuthenticationState).mockReturnValue({
    status: "authenticated",
    user: owner,
  });
  vi.mocked(resolveHousehold).mockResolvedValue(household);
});

describe("HouseholdAccessProvider", () => {
  it("resolves and exposes household context for the authenticated account", async () => {
    renderProvider();

    expect(await screen.findByTestId("state")).toHaveTextContent("ready");
    expect(screen.getByTestId("household")).toHaveTextContent("owner-123");
    expect(getIdToken).toHaveBeenCalledExactlyOnceWith(true);
    expect(resolveHousehold).toHaveBeenCalledExactlyOnceWith(owner);
  });

  it("reuses in-flight household initialization when StrictMode replays the effect", async () => {
    render(
      <StrictMode>
        <HouseholdAccessProvider>
          <Consumer />
        </HouseholdAccessProvider>
      </StrictMode>,
    );

    expect(await screen.findByTestId("state")).toHaveTextContent("ready");
    expect(getIdToken).toHaveBeenCalledExactlyOnceWith(true);
    expect(resolveHousehold).toHaveBeenCalledExactlyOnceWith(owner);
  });

  it("does not resolve a household while authentication is loading", () => {
    vi.mocked(useAuthenticationState).mockReturnValue({ status: "loading" });

    renderProvider();

    expect(screen.getByTestId("state")).toHaveTextContent("loading");
    expect(resolveHousehold).not.toHaveBeenCalled();
  });

  it("clears household context when the account signs out", async () => {
    const { rerender } = renderProvider();
    expect(await screen.findByTestId("state")).toHaveTextContent("ready");

    vi.mocked(useAuthenticationState).mockReturnValue({
      status: "unauthenticated",
    });
    rerender(
      <HouseholdAccessProvider>
        <Consumer />
      </HouseholdAccessProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("state")).toHaveTextContent("loading");
    });
    expect(screen.queryByTestId("household")).not.toBeInTheDocument();
  });

  it("exposes a recoverable error and retries household resolution when requested", async () => {
    vi.mocked(resolveHousehold)
      .mockRejectedValueOnce(new Error("Household unavailable"))
      .mockResolvedValueOnce(household);

    renderProvider();

    expect(await screen.findByTestId("error")).toHaveTextContent(
      "Household unavailable",
    );

    act(() => {
      screen.getByRole("button", { name: "Retry household access" }).click();
    });

    await waitFor(() => {
      expect(screen.getByTestId("state")).toHaveTextContent("ready");
    });
    expect(resolveHousehold).toHaveBeenCalledTimes(2);
  });

  it("does not publish a stale result after the authenticated account changes", async () => {
    let completeFirstRequest: ((value: typeof household) => void) | undefined;
    vi.mocked(resolveHousehold)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            completeFirstRequest = resolve;
          }),
      )
      .mockResolvedValueOnce({
        ...household,
        householdId: "household-456",
        ownerUid: "owner-456",
      });

    const { rerender } = renderProvider();

    vi.mocked(useAuthenticationState).mockReturnValue({
      status: "authenticated",
      user: {
        uid: "owner-456",
        email: "other@example.com",
        getIdToken: vi.fn().mockResolvedValue("other-id-token"),
      } as unknown as User,
    });
    rerender(
      <HouseholdAccessProvider>
        <Consumer />
      </HouseholdAccessProvider>,
    );

    expect(await screen.findByTestId("household")).toHaveTextContent("owner-456");

    await act(async () => {
      completeFirstRequest?.(household);
    });

    expect(screen.getByTestId("household")).toHaveTextContent("owner-456");
  });
});
