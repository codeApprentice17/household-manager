import type { Auth } from "firebase/auth";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { HouseholdAccessGate } from "./HouseholdAccessGate";
import { authentication as defaultAuthentication } from "./firebase";
import { AuthenticationPage } from "../screens/authentication/AuthenticationPage";
import { PurchasePage } from "../screens/purchases/PurchasePage";
import { AuthenticationStateProvider } from "../state/AuthenticationState";
import { HouseholdAccessProvider } from "../state/HouseholdAccessState";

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
        authenticatedScreen={\n          <HouseholdAccessProvider>\n            <HouseholdAccessGate>\n              <PurchasePage authentication={authentication} />\n            </HouseholdAccessGate>\n          </HouseholdAccessProvider>\n        }
      />
    </AuthenticationStateProvider>
  );
}
