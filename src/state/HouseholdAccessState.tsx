import type { User } from "firebase/auth";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  HouseholdAccessError,
  HouseholdInvitationEmailNotVerifiedError,
  resolveHousehold,
  type HouseholdInvitationReference,
} from "../services/householdAccess";
import { useAuthenticationState } from "./AuthenticationState";
import type { HouseholdContext } from "../models/Household";

type HouseholdAccessState =
  | { status: "loading" }
  | { status: "ready"; userId: string; household: HouseholdContext }
  | {
      status: "error";
      user: User;
      message: string;
      requiresEmailVerification: boolean;
    };

interface HouseholdAccessContextValue {
  state: HouseholdAccessState;
  retry: () => void;
}

const HouseholdAccessContext =
  createContext<HouseholdAccessContextValue | undefined>(undefined);

interface HouseholdAccessProviderProps {
  children: ReactNode;
}

function getInvitationReference(): HouseholdInvitationReference | undefined {
  const parameters = new URLSearchParams(window.location.search);
  const householdId = parameters.get("householdInvite");
  const invitationId = parameters.get("invitation");

  if (!householdId && !invitationId) return undefined;
  if (!householdId || !invitationId) {
    throw new HouseholdAccessError(
      "This household invitation link is incomplete or invalid.",
    );
  }

  return { householdId, invitationId };
}

function clearInvitationReference() {
  const url = new URL(window.location.href);
  url.searchParams.delete("householdInvite");
  url.searchParams.delete("invitation");
  window.history.replaceState({}, "", url.toString());
}

export function HouseholdAccessProvider({
  children,
}: HouseholdAccessProviderProps) {
  const authenticationState = useAuthenticationState();
  const [state, setState] = useState<HouseholdAccessState>({
    status: "loading",
  });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (authenticationState.status !== "authenticated") {
      setState({ status: "loading" });
      return;
    }

    const user = authenticationState.user;
    let isCurrentRequest = true;
    setState({ status: "loading" });

    async function loadHousehold() {
      try {
        const invitation = getInvitationReference();
        const household = await resolveHousehold(user, invitation);

        if (isCurrentRequest) {
          if (invitation) clearInvitationReference();
          setState({
            status: "ready",
            userId: user.uid,
            household,
          });
        }
      } catch (error) {
        if (isCurrentRequest) {
          setState({
            status: "error",
            user,
            message:
              error instanceof Error
                ? error.message
                : "We couldn't load your household. Please try again.",
            requiresEmailVerification:
              error instanceof HouseholdInvitationEmailNotVerifiedError,
          });
        }
      }
    }

    void loadHousehold();

    return () => {
      isCurrentRequest = false;
    };
  }, [authenticationState, retryCount]);

  return (
    <HouseholdAccessContext.Provider
      value={{
        state,
        retry: () => setRetryCount((count) => count + 1),
      }}
    >
      {children}
    </HouseholdAccessContext.Provider>
  );
}

export function useHouseholdAccess(): HouseholdAccessContextValue {
  const context = useContext(HouseholdAccessContext);

  if (!context) {
    throw new Error(
      "useHouseholdAccess must be used within HouseholdAccessProvider.",
    );
  }

  return context;
}
