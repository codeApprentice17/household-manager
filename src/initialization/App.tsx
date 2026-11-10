import type { Auth } from "firebase/auth";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { authentication as defaultAuthentication } from "./firebase";
import { AuthenticationPage } from "../screens/authentication/AuthenticationPage";
import { PurchasePage } from "../screens/purchases/PurchasePage";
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
        authenticatedScreen={<PurchasePage authentication={authentication} />}
      />
    </AuthenticationStateProvider>
  );
}
