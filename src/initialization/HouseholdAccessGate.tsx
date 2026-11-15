import type { ReactNode } from "react";

import { useHouseholdAccess } from "../state/HouseholdAccessState";

interface HouseholdAccessGateProps {
  children: ReactNode;
}

export function HouseholdAccessGate({ children }: HouseholdAccessGateProps) {
  const { state, retry } = useHouseholdAccess();

  if (state.status === "loading") {
    return (
      <main aria-busy="true">
        <p role="status">Preparing your household…</p>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="page-shell">
        <section className="surface-card household-access-error">
          <h1>Household access</h1>
          <p role="alert">{state.message}</p>
          <button
            className="button button--secondary"
            onClick={retry}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  return children;
}
