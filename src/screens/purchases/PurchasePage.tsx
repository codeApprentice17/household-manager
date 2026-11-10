import { useEffect, useState } from "react";

import type { Purchase } from "../../models/Purchase";
import { listPurchases } from "../../services/purchaseDataAccess";
import { useAuthenticationState } from "../../state/AuthenticationState";

type PurchaseHistoryState =
  | { status: "loading" }
  | { status: "loaded"; userId: string; purchases: Purchase[] }
  | { status: "error"; userId: string };

export function PurchasePage() {
  const authenticationState = useAuthenticationState();
  const userId =
    authenticationState.status === "authenticated"
      ? authenticationState.user.uid
      : null;
  const [retryCount, setRetryCount] = useState(0);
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
          setHistoryState({ status: "loaded", userId, purchases });
        }
      })
      .catch(() => {
        if (isCurrentRequest) {
          setHistoryState({ status: "error", userId });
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

  const isLoading =
    historyState.status === "loading" ||
    ("userId" in historyState && historyState.userId !== userId);

  return (
    <main>
      <h1>Purchases</h1>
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
                </li>
              ))}
            </ul>
          )}
      </section>
    </main>
  );
}
