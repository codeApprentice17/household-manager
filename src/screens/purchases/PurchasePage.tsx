import { useEffect, useState } from "react";
import type { Auth } from "firebase/auth";

import { authentication as defaultAuthentication } from "../../initialization/firebase";
import type { Purchase } from "../../models/Purchase";
import type { PlannedItem } from "../../models/PlannedItem";
import { PurchaseEntryForm } from "./entry-form/PurchaseEntryForm";
import { ShoppingList } from "./shopping-list/ShoppingList";
import { signOut } from "../../services/authenticationService";
import {
  completePlannedItemPurchase,
  createPurchase,
  deletePurchase,
  listPurchases,
  updatePurchase,
} from "../../services/purchaseDataAccess";
import {
  createPlannedItem,
  listPlannedItems,
} from "../../services/plannedItemDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";
import { useHouseholdAccess } from "../../state/HouseholdAccessState";
import { HouseholdPanel } from "../household/HouseholdPanel";
import type { ValidPurchase } from "../../validation/purchaseValidation";

type PlannedItemsState =
  | { status: "loading" }
  | { status: "loaded"; userId: string; items: PlannedItem[] }
  | { status: "error"; userId: string };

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
  const householdAccess = useHouseholdAccess();
  const household = householdAccess.state.status === "ready"
    ? householdAccess.state.household
    : null;
  const storageOwnerUid = household?.ownerUid ?? null;
  const userId =
    authenticationState.status === "authenticated"
      ? authenticationState.user.uid
      : null;
  const [purchaseSearchQuery, setPurchaseSearchQuery] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [plannedItemsRetryCount, setPlannedItemsRetryCount] = useState(0);
  const [plannedItemsState, setPlannedItemsState] = useState<PlannedItemsState>({ status: "loading" });
  const [addPlannedItemError, setAddPlannedItemError] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [completingPlannedItem, setCompletingPlannedItem] = useState<PlannedItem | null>(null);
  const [isCompletingPurchase, setIsCompletingPurchase] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState<Purchase | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [historyState, setHistoryState] = useState<PurchaseHistoryState>({
    status: "loading",
  });

  useEffect(() => {
    if (!userId || !storageOwnerUid) {
      setHistoryState({ status: "loading" });
      return;
    }

    let isCurrentRequest = true;
    setHistoryState({ status: "loading" });

    listPurchases(storageOwnerUid)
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
  }, [userId, storageOwnerUid, retryCount]);

  useEffect(() => {
    if (!userId || !household || !storageOwnerUid) {
  const canonicalOwnerUid = storageOwnerUid;
      setPlannedItemsState({ status: "loading" });
      return;
    }

    let isCurrentRequest = true;
    setPlannedItemsState({ status: "loading" });

    listPlannedItems(canonicalOwnerUid)
      .then((items) => {
        if (isCurrentRequest) {
          setPlannedItemsState({ status: "loaded", userId, items });
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setPlannedItemsState({ status: "error", userId });
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [userId, canonicalOwnerUid, plannedItemsRetryCount]);

  if (!userId || !household || !canonicalOwnerUid) {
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
  const purchases =
    historyState.status === "loaded" &&
    historyState.userId === authenticatedUserId
      ? historyState.purchases
      : [];
  const normalizedSearchQuery = purchaseSearchQuery.trim().toLocaleLowerCase();
  const filteredPurchases = normalizedSearchQuery
    ? purchases.filter((purchase) =>
        purchase.itemName.toLocaleLowerCase().includes(normalizedSearchQuery),
      )
    : purchases;

  async function handleSignOut() {
    setSignOutError(null);

    try {
      await signOut(authentication);
    } catch {
      setSignOutError("We couldn't sign you out. Please try again.");
    }
  }

  async function handleSave(purchase: ValidPurchase) {
    let savedPurchase: Purchase;

    if (completingPlannedItem) {
      setIsCompletingPurchase(true);
      try {
        savedPurchase = await completePlannedItemPurchase(
          canonicalOwnerUid,
          completingPlannedItem.id,
          purchase,
        );
      } finally {
        setIsCompletingPurchase(false);
      }
    } else if (editingPurchase) {
      savedPurchase = await updatePurchase(
        canonicalOwnerUid,
        editingPurchase.id,
        purchase,
      );
    } else {
      savedPurchase = await createPurchase(canonicalOwnerUid, purchase);
    }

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

    if (completingPlannedItem) {
      setPlannedItemsState((current) =>
        current.status === "loaded" && current.userId === authenticatedUserId
          ? {
              ...current,
              items: current.items.filter(
                (item) => item.id !== completingPlannedItem.id,
              ),
            }
          : current,
      );
      setCompletingPlannedItem(null);
    }
  }

  async function handleAddToShoppingList(purchase: Purchase) {
    setAddPlannedItemError(null);

    try {
      await createPlannedItem(canonicalOwnerUid, {
        itemName: purchase.itemName,
        previousPriceCents: purchase.priceCents,
        previousStore: purchase.store,
      });

      try {
        const items = await listPlannedItems(canonicalOwnerUid);
        setPlannedItemsState({
          status: "loaded",
          userId: authenticatedUserId,
          items,
        });
      } catch {
        setPlannedItemsState({
          status: "error",
          userId: authenticatedUserId,
        });
      }
    } catch {
      setAddPlannedItemError(
        "We couldn't add this item to your shopping list. Please try again.",
      );
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeletion || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deletePurchase(canonicalOwnerUid, pendingDeletion.id);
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
    <>
      <header className="app-header">
        <div className="app-header__inner">
          <a className="app-brand" href="/" aria-label="Household Manager home">
            <span className="app-brand__mark" aria-hidden="true">
              H
            </span>
            <span className="app-brand__name">Household Manager</span>
          </a>
          <button
            className="button button--quiet"
            type="button"
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="page-shell">
        <div className="page-intro">
          <p className="page-eyebrow">HOUSEHOLD FINANCES</p>
          <h1>Purchases</h1>
          <p className="page-description">
            A clear view of what your household has bought.
          </p>
        </div>

        {signOutError && (
          <p className="feedback feedback--error" role="alert">
            {signOutError}
          </p>
        )}

        <HouseholdPanel household={household} />

        <div className="purchase-sections">
          <PurchaseEntryForm
            key={
              editingPurchase?.id ??
              completingPlannedItem?.id ??
              "new-purchase"
            }
            onSave={handleSave}
            purchase={editingPurchase ?? undefined}
            initialValues={
              completingPlannedItem
                ? {
                    itemName: completingPlannedItem.itemName,
                    price: (completingPlannedItem.previousPriceCents / 100).toFixed(2),
                    store: completingPlannedItem.previousStore,
                  }
                : undefined
            }
            mode={completingPlannedItem ? "completion" : "create"}
            onCancelEdit={() => setEditingPurchase(null)}
            onCancelCompletion={() => setCompletingPlannedItem(null)}
          />

          <ShoppingList
            items={
              plannedItemsState.status === "loaded" &&
              plannedItemsState.userId === authenticatedUserId
                ? plannedItemsState.items
                : []
            }
            status={
              plannedItemsState.status === "loaded" &&
              plannedItemsState.userId !== authenticatedUserId
                ? "loading"
                : plannedItemsState.status
            }
            onRetry={() => setPlannedItemsRetryCount((count) => count + 1)}
            onMarkAsPurchased={(item) => {
              if (isCompletingPurchase) return;
              setEditingPurchase(null);
              setCompletingPlannedItem(item);
            }}
            completionDisabled={isCompletingPurchase}
          />
          {addPlannedItemError && (
            <p className="feedback feedback--error" role="alert">
              {addPlannedItemError}
            </p>
          )}

          <section
            aria-labelledby="purchase-history-heading"
            aria-busy={isLoading}
            className="surface-card purchase-history"
          >
            <div className="section-heading">
              <div>
                <p className="section-eyebrow">YOUR RECORDS</p>
                <h2 id="purchase-history-heading">Purchase history</h2>
              </div>
            </div>

            {!isLoading && purchases.length > 0 && (
              <div className="purchase-history__search">
                <label htmlFor="purchase-history-search">Search purchase history</label>
                <input
                  id="purchase-history-search"
                  type="search"
                  value={purchaseSearchQuery}
                  onChange={(event) => setPurchaseSearchQuery(event.target.value)}
                  placeholder="Search by item name"
                />
              </div>
            )}

            {isLoading && (
              <p className="feedback feedback--loading" role="status">
                Loading purchases…
              </p>
            )}

            {!isLoading && historyState.status === "error" && (
              <div className="empty-state">
                <p className="feedback feedback--error" role="alert">
                  We couldn't load your purchases.
                </p>
                <button
                  className="button button--secondary"
                  type="button"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  Try again
                </button>
              </div>
            )}

            {!isLoading &&
              historyState.status === "loaded" &&
              historyState.purchases.length === 0 && (
                <p className="empty-state">No purchases yet</p>
              )}

            {!isLoading && purchases.length > 0 && filteredPurchases.length === 0 && (
              <p className="empty-state" role="status">
                No purchases match "{purchaseSearchQuery.trim()}".
              </p>
            )}

            {!isLoading &&
              filteredPurchases.length > 0 && (
                <ul className="purchase-list">
                  {filteredPurchases.map((purchase) => (
                    <li className="purchase-card" key={purchase.id}>
                      <div className="purchase-card__content">
                        <h3 className="purchase-card__name">
                          {purchase.itemName}
                        </h3>
                        <p className="purchase-card__price">
                          Price: {(purchase.priceCents / 100).toFixed(2)}
                        </p>
                        <p className="purchase-card__meta">
                          Store: {purchase.store}
                        </p>
                        <p className="purchase-card__meta">
                          Date: {purchase.purchaseDate}
                        </p>
                      </div>
                      <div className="purchase-card__actions">
                        <button
                          className="button button--text"
                          type="button"
                          disabled={isCompletingPurchase}
                          onClick={() => void handleAddToShoppingList(purchase)}
                          aria-label={`Add ${purchase.itemName} to shopping list`}
                        >
                          Add to shopping list
                        </button>
                        <button
                          className="button button--text"
                          type="button"
                          disabled={isCompletingPurchase}
                          onClick={() => {
                            setCompletingPlannedItem(null);
                            setEditingPurchase(purchase);
                          }}
                          aria-label={`Edit ${purchase.itemName}`}
                        >
                          Edit
                        </button>
                        <button
                          className="button button--text button--danger"
                          type="button"
                          disabled={isCompletingPurchase}
                          onClick={() => {
                            setDeleteError(null);
                            setPendingDeletion(purchase);
                          }}
                          aria-label={`Delete ${purchase.itemName}`}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        </div>

        {pendingDeletion && (
          <div className="dialog-backdrop">
            <div
              className="confirmation-dialog"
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
              <p className="section-eyebrow">CONFIRM ACTION</p>
              <h2 id="delete-purchase-title">Delete purchase?</h2>
              <p id="delete-purchase-description">
                Are you sure you want to permanently delete{" "}
                {pendingDeletion.itemName}?
              </p>
              {deleteError && (
                <p className="feedback feedback--error" role="alert">
                  {deleteError}
                </p>
              )}
              <div className="confirmation-dialog__actions">
                <button
                  className="button button--secondary"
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
                  className="button button--danger-solid"
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                >
                  {isDeleting ? "Deleting…" : "Delete purchase"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
