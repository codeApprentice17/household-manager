import type { User } from "firebase/auth";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  HouseholdAccessError,
  HouseholdInvitationEmailNotVerifiedError,
  resolveHousehold,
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

export function HouseholdAccessProvider({
  children,
}: HouseholdAccessProviderProps) {
  const authenticationState = useAuthenticationState();
  const [state, setState] = useState<HouseholdAccessState>({
    status: "loading",
  });
  const [retryCount, setRetryCount] = useState(0);
  const householdRequestRef = useRef<{
    userId: string;
    promise: Promise<HouseholdContext>;
  } | null>(null);

  useEffect(() => {
    if (authenticationState.status !== "authenticated") {
      setState({ status: "loading" });
      if (authenticationState.status === "unauthenticated") {
        householdRequestRef.current = null;
      }
      return;
    }

    const user = authenticationState.user;
    let isCurrentRequest = true;
    setState({ status: "loading" });

    const existingRequest = householdRequestRef.current;
    const householdPromise =
      existingRequest?.userId === user.uid
        ? existingRequest.promise
        : user.getIdToken(true).then(() => resolveHousehold(user));

    if (existingRequest?.userId !== user.uid) {
      householdRequestRef.current = {
        userId: user.uid,
        promise: householdPromise,
      };
    }

    async function loadHousehold() {
      try {
        const household = await householdPromise;

        if (isCurrentRequest) {
          setState({ status: "ready", userId: user.uid, household });
        }
      } catch (error) {
        if (householdRequestRef.current?.promise === householdPromise) {
          householdRequestRef.current = null;
        }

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
      value={{ state, retry: () => setRetryCount((count) => count + 1) }}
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
