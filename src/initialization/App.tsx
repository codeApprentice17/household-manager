import type { Auth } from "firebase/auth";

import { ApplicationAccessGate } from "./ApplicationAccessGate";
import { HouseholdAccessGate } from "./HouseholdAccessGate";
import { authentication as defaultAuthentication } from "./firebase";
import { AuthenticationPage } from "../screens/authentication/AuthenticationPage";
import { HouseholdPanel } from "../screens/household/HouseholdPanel";
import { PurchasePage } from "../screens/purchases/PurchasePage";
import { AuthenticationStateProvider } from "../state/AuthenticationState";
import { HouseholdAccessProvider } from "../state/HouseholdAccessState";

interface AppProps {
  authentication?: Auth;
}

function AuthenticatedApplication({ authentication }: { authentication: Auth }) {
  return (
    <HouseholdAccessProvider>
      <HouseholdAccessGate>
        <PurchasePage authentication={authentication} />
      </HouseholdAccessGate>
    </HouseholdAccessProvider>
  );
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
          <AuthenticatedApplication authentication={authentication} />
        }
      />
    </AuthenticationStateProvider>
  );
}
