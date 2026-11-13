import { useEffect, useState } from "react";
import type { Auth } from "firebase/auth";

import { authentication as defaultAuthentication } from "../../initialization/firebase";
import type { Purchase } from "../../models/Purchase";
import { PurchaseEntryForm } from "./entry-form/PurchaseEntryForm";
import { signOut } from "../../services/authenticationService";
import {
  createPurchase,
  deletePurchase,
  listPurchases,
  updatePurchase,
} from "../../services/purchaseDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";
import type { ValidPurchase } from "../../validation/purchaseValidation";

type PurchaseHistoryState =
  | { status: "loading" }
  | { status: "loaded"; userId: string; purchases: Purchase[] }
  | { status: "error"; userId: string };

function mergePurchases(
  current: Purchase[],
  incoming: Purchase[],
): Purchase[] {
  const purchasesById = new Map(
    [...current, ...incoming].map((purchase) => [purchase.id, purchase]),
  );

  return [...purchasesById.values()].sort((first, second) =>
    second.purchaseDate.localeCompare(first.purchaseDate),
  );
}

interface PurchasePageProps {
  authentication?: Auth;
}

export function PurchasePage({
  authentication = defaultAuthentication,
}: PurchasePageProps = {}) {
  const authenticationState = useAuthenticationState();
  const userId =
    authenticationState.status === "authenticated"
      ? authenticationState.user.uid
      : null;
  const [retryCount, setRetryCount] = useState(0);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [pendingDeletion, setPendingDeletion] = useState<Purchase | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [historyState, setHistoryState] = useState<PurchaseHistoryState>({
    status: "loading",
  });

  useEffect(() => {
    if (!userId) {
      setHistoryState({ status: "loading" });
      return;
    }

    let isCurrentRequest = true;

    setHistoryState({ status: "loading" });

    listPurchases(userId)
      .then((purchases) => {
        if (isCurrentRequest) {
          setHistoryState((current) => ({
            status: "loaded",
            userId,
            purchases: mergePurchases(
              current.status === "loaded" && current.userId === userId
                ? current.purchases
                : [],
              purchases,
            ),
          }));
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setHistoryState((current) =>
            current.status === "loaded" && current.userId === userId
              ? current
              : { status: "error", userId },
          );
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [userId, retryCount]);

  if (!userId) {
    return (
      <main>
        <p role="status">Loading your account…</p>
      </main>
    );
  }

  const authenticatedUserId = userId;
  const isLoading =
    historyState.status === "loading" ||
    ("userId" in historyState && historyState.userId !== authenticatedUserId);

  async function handleSignOut() {
    setSignOutError(null);

    try {
      await signOut(authentication);
    } catch {
      setSignOutError("We couldn't sign you out. Please try again.");
    }
  }

  async function handleSave(purchase: ValidPurchase) {
    const savedPurchase = editingPurchase
      ? await updatePurchase(
          authenticatedUserId,
          editingPurchase.id,
          purchase,
        )
      : await createPurchase(authenticatedUserId, purchase);

    setHistoryState((current) => ({
      status: "loaded",
      userId: authenticatedUserId,
      purchases: mergePurchases(
        current.status === "loaded" && current.userId === authenticatedUserId
          ? current.purchases
          : [],
        [savedPurchase],
      ),
    }));

    if (editingPurchase) {
      setEditingPurchase(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeletion || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deletePurchase(authenticatedUserId, pendingDeletion.id);
      setHistoryState((current) => {
        if (current.status !== "loaded" || current.userId !== authenticatedUserId) {
          return current;
        }

        return {
          ...current,
          purchases: current.purchases.filter(
            (purchase) => purchase.id !== pendingDeletion.id,
          ),
        };
      });
      setEditingPurchase((current) =>
        current?.id === pendingDeletion.id ? null : current,
      );
      setPendingDeletion(null);
    } catch {
      setDeleteError("We couldn't delete your purchase. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <main>
      <h1>Purchases</h1>
      <button type="button" onClick={() => void handleSignOut()}>
        Sign out
      </button>
      {signOutError && <p role="alert">{signOutError}</p>}
      <PurchaseEntryForm
        key={editingPurchase?.id ?? "new-purchase"}
        onSave={handleSave}
        purchase={editingPurchase ?? undefined}
        onCancelEdit={() => setEditingPurchase(null)}
      />

      <section aria-labelledby="purchase-history-heading" aria-busy={isLoading}>
        <h2 id="purchase-history-heading">Purchase history</h2>

        {isLoading && <p role="status">Loading purchases…</p>}

        {!isLoading && historyState.status === "error" && (
          <>
            <p role="alert">We couldn't load your purchases.</p>
            <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
              Try again
            </button>
          </>
        )}

        {!isLoading &&
          historyState.status === "loaded" &&
          historyState.purchases.length === 0 && <p>No purchases yet</p>}

        {!isLoading &&
          historyState.status === "loaded" &&
          historyState.purchases.length > 0 && (
            <ul>
              {historyState.purchases.map((purchase) => (
                <li key={purchase.id}>
                  <h3>{purchase.itemName}</h3>
                  <p>Price: {(purchase.priceCents / 100).toFixed(2)}</p>
                  <p>Store: {purchase.store}</p>
                  <p>Date: {purchase.purchaseDate}</p>
                  <button
                    type="button"
                    onClick={() => setEditingPurchase(purchase)}
                    aria-label={`Edit ${purchase.itemName}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setPendingDeletion(purchase);
                    }}
                    aria-label={`Delete ${purchase.itemName}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
      </section>

      {pendingDeletion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-purchase-title"
          aria-describedby="delete-purchase-description"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isDeleting) {
              event.preventDefault();
              setPendingDeletion(null);
              setDeleteError(null);
            }
          }}
        >
          <h2 id="delete-purchase-title">Delete purchase?</h2>
          <p id="delete-purchase-description">
            Are you sure you want to permanently delete {pendingDeletion.itemName}?
          </p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <button
            type="button"
            autoFocus
            disabled={isDeleting}
            onClick={() => {
              setPendingDeletion(null);
              setDeleteError(null);
            }}
          >
            Cancel deletion
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleConfirmDelete()}
          >
            {isDeleting ? "Deleting…" : "Delete purchase"}
          </button>
        </div>
      )}
    </main>
  );
}
