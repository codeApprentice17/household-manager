import type { ReactNode } from "react";

import { useAuthenticationState } from "../state/AuthenticationState";

interface ApplicationAccessGateProps {
  authenticationScreen: ReactNode;
  authenticatedScreen: ReactNode;
}

export function ApplicationAccessGate({
  authenticationScreen,
  authenticatedScreen,
}: ApplicationAccessGateProps) {
  const state = useAuthenticationState();

  if (state.status === "loading") {
    return <main aria-busy="true"><p role="status">Loading your account…</p></main>;
  }

  return state.status === "authenticated"
    ? authenticatedScreen
    : authenticationScreen;
}
