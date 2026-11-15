import { sendEmailVerification } from "firebase/auth";
import { useState, type ReactNode } from "react";

import { useHouseholdAccess } from "../state/HouseholdAccessState";

interface HouseholdAccessGateProps {
  children: ReactNode;
}

export function HouseholdAccessGate({
  children,
}: HouseholdAccessGateProps) {
  const { state, retry } = useHouseholdAccess();
  const [verificationMessage, setVerificationMessage] = useState<string | null>(
    null,
  );
  const [isSendingVerification, setIsSendingVerification] = useState(false);

  if (state.status === "loading") {
    return (
      <main aria-busy="true">
        <p role="status">Preparing your household…</p>
      </main>
    );
  }

  if (state.status === "error") {
    async function handleSendVerification() {
      setIsSendingVerification(true);
      setVerificationMessage(null);

      try {
        await sendEmailVerification(state.user);
        setVerificationMessage(
          "Verification email sent. Open the link in that email, then return here and select I've verified my email.",
        );
      } catch {
        setVerificationMessage(
          "We couldn't send a verification email. Please try again.",
        );
      } finally {
        setIsSendingVerification(false);
      }
    }

    return (
      <main className="page-shell">
        <section className="surface-card household-access-error">
          <h1>Household access</h1>
          <p role="alert">{state.message}</p>
          {state.requiresEmailVerification && (
            <button
              className="button button--primary"
              disabled={isSendingVerification}
              onClick={() => void handleSendVerification()}
              type="button"
            >
              {isSendingVerification ? "Sending…" : "Send verification email"}
            </button>
          )}
          {verificationMessage && (
            <p role="status">{verificationMessage}</p>
          )}
          <button
            className="button button--secondary"
            onClick={retry}
            type="button"
          >
            {state.requiresEmailVerification
              ? "I've verified my email"
              : "Try again"}
          </button>
        </section>
      </main>
    );
  }

  return children;
}
