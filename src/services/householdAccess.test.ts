import { collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { firestore } from "../initialization/firestore";
import { HouseholdAccessError, resolveHousehold } from "./householdAccess";

vi.mock("../initialization/firestore", () => ({
  firestore: { name: "test-firestore" },
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(),
}));

const user = {
  uid: "owner-123",
  email: " Owner@Example.com ",
} as never;

const householdId = "household-123";

function reference(path: string) {
  return { path, id: path === "households" ? householdId : path.split("/").at(-1) };
}

function snapshot(data?: Record<string, unknown>) {
  return {
    exists: () => data !== undefined,
    data: () => data,
  };
}

function transactionHarness(
  documents: Record<string, Record<string, unknown> | undefined>,
) {
  const transaction = {
    get: vi.fn(async (ref: { path: string }) => snapshot(documents[ref.path])),
    set: vi.fn(),
  };
  vi.mocked(runTransaction).mockImplementation(async (_database, operation) =>
    operation(transaction as never),
  );
  return transaction;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(collection).mockReturnValue(reference("households") as never);
  vi.mocked(doc).mockImplementation((...args: unknown[]) => {
    if (args.length === 1 && typeof args[0] === "object") return reference("households") as never;
    return reference(args.slice(1).join("/")) as never;
  });
  vi.mocked(serverTimestamp).mockReturnValue("server-timestamp" as never);
});

describe("resolveHousehold", () => {
  it("atomically creates a household, owner membership, and user association for a new account", async () => {
    const transaction = transactionHarness({
      "users/owner-123/household/current": undefined,
    });

    await expect(resolveHousehold(user)).resolves.toEqual({
      householdId,
      ownerUid: "owner-123",
      role: "owner",
    });

    expect(runTransaction).toHaveBeenCalledExactlyOnceWith(
      firestore,
      expect.any(Function),
    );
    expect(transaction.set).toHaveBeenCalledTimes(3);
    expect(transaction.set).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ path: "households" }),
      { ownerUid: "owner-123", createdAt: "server-timestamp" },
    );
    expect(transaction.set).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ path: `households/${householdId}/members/owner-123` }),
      {
        role: "owner",
        email: "owner@example.com",
        createdAt: "server-timestamp",
      },
    );
    expect(transaction.set).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ path: "users/owner-123/household/current" }),
      {
        householdId,
        ownerUid: "owner-123",
        createdAt: "server-timestamp",
      },
    );
  });

  it("resolves an existing household association without creating or changing records", async () => {
    const transaction = transactionHarness({
      "users/member-456/household/current": {
        householdId,
        ownerUid: "owner-123",
      },
      [`households/${householdId}`]: { ownerUid: "owner-123" },
      [`households/${householdId}/members/member-456`]: { role: "member" },
    });

    await expect(
      resolveHousehold({ uid: "member-456", email: "member@example.com" } as never),
    ).resolves.toEqual({
      householdId,
      ownerUid: "owner-123",
      role: "member",
    });

    expect(transaction.set).not.toHaveBeenCalled();
  });

  it("rejects an association when the corresponding household membership is missing", async () => {
    transactionHarness({
      "users/member-456/household/current": {
        householdId,
        ownerUid: "owner-123",
      },
      [`households/${householdId}`]: { ownerUid: "owner-123" },
      [`households/${householdId}/members/member-456`]: undefined,
    });

    await expect(
      resolveHousehold({ uid: "member-456", email: "member@example.com" } as never),
    ).rejects.toBeInstanceOf(HouseholdAccessError);
  });

  it("rejects an association whose canonical owner does not match the household", async () => {
    transactionHarness({
      "users/member-456/household/current": {
        householdId,
        ownerUid: "different-owner",
      },
      [`households/${householdId}`]: { ownerUid: "owner-123" },
      [`households/${householdId}/members/member-456`]: { role: "member" },
    });

    await expect(
      resolveHousehold({ uid: "member-456", email: "member@example.com" } as never),
    ).rejects.toBeInstanceOf(HouseholdAccessError);
  });
});
