import type { Auth } from "firebase/auth";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { authentication as defaultAuthentication } from "./firebase";
import { AuthenticationStateProvider } from "../state/AuthenticationState";

interface AppProps {
  authentication?: Auth;
}

export function App({
  authentication = defaultAuthentication,
}: AppProps) {
  return (
    <AuthenticationStateProvider authentication={authentication}>
      <ApplicationAccessGate
        authenticationScreen={
          <main>
            <h1>Sign in or register</h1>
            <p>Authentication form is the next implementation step.</p>
          </main>
        }
        authenticatedScreen={
          <main>
            <h1>Purchases</h1>
            <p>Purchase management is the next implementation step.</p>
          </main>
        }
      />
    </AuthenticationStateProvider>
  );
}
