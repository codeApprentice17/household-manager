import {
  onAuthStateChanged,
  type Auth,
  type User,
} from "firebase/auth";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AuthenticationState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; user: User };

const AuthenticationStateContext =
  createContext<AuthenticationState | undefined>(undefined);

interface AuthenticationStateProviderProps {
  authentication: Auth;
  children: ReactNode;
}

export function AuthenticationStateProvider({
  authentication,
  children,
}: AuthenticationStateProviderProps) {
  const [state, setState] = useState<AuthenticationState>({
    status: "loading",
  });

  useEffect(() => {
    return onAuthStateChanged(authentication, (user) => {
      setState(
        user
          ? { status: "authenticated", user }
          : { status: "unauthenticated" },
      );
    });
  }, [authentication]);

  return (
    <AuthenticationStateContext.Provider value={state}>
      {children}
    </AuthenticationStateContext.Provider>
  );
}

export function useAuthenticationState(): AuthenticationState {
  const state = useContext(AuthenticationStateContext);

  if (!state) {
    throw new Error(
      "useAuthenticationState must be used within AuthenticationStateProvider.",
    );
  }

  return state;
}
