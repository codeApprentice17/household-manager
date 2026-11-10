import type { Auth } from "firebase/auth";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { authentication as defaultAuthentication } from "./firebase";
import { AuthenticationPage } from "../screens/authentication/AuthenticationPage";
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
          <AuthenticationPage authentication={authentication} />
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
