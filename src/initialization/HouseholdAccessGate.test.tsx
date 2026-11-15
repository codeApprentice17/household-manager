// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HouseholdAccessGate } from "./HouseholdAccessGate";
import { useHouseholdAccess } from "../state/HouseholdAccessState";

vi.mock("../state/HouseholdAccessState", () => ({
  useHouseholdAccess: vi.fn(),
}));

const retry = vi.fn();

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useHouseholdAccess).mockReturnValue({
    state: { status: "loading" },
    retry,
  });
});

describe("HouseholdAccessGate", () => {
  it("keeps the authenticated application hidden while household access is loading", () => {
    render(
      <HouseholdAccessGate>
        <h1>Purchases</h1>
      </HouseholdAccessGate>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparing your household",
    );
    expect(screen.queryByRole("heading", { name: "Purchases" })).not.toBeInTheDocument();
  });

  it("renders the authenticated application only after household access is ready", () => {
    vi.mocked(useHouseholdAccess).mockReturnValue({
      state: {
        status: "ready",
        userId: "member-456",
        household: {
          householdId: "household-123",
          ownerUid: "owner-123",
          role: "member",
        },
      },
      retry,
    });

    render(
      <HouseholdAccessGate>
        <h1>Purchases</h1>
      </HouseholdAccessGate>,
    );

    expect(screen.getByRole("heading", { name: "Purchases" })).toBeInTheDocument();
  });

  it("shows a recoverable error and retries household access", () => {
    vi.mocked(useHouseholdAccess).mockReturnValue({
      state: {
        status: "error",
        user: { uid: "member-456" } as never,
        message: "Your household could not be loaded.",
        requiresEmailVerification: false,
      },
      retry,
    });

    render(
      <HouseholdAccessGate>
        <h1>Purchases</h1>
      </HouseholdAccessGate>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your household could not be loaded.",
    );
    expect(screen.queryByRole("heading", { name: "Purchases" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
