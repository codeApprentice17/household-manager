import type { Auth } from "firebase/auth";

import {
  registerAccount,
  signIn,
} from "../../services/authenticationService";
import { AuthenticationForm } from "./form/AuthenticationForm";

interface AuthenticationPageProps {
  authentication: Auth;
}

export function AuthenticationPage({
  authentication,
}: AuthenticationPageProps) {
  return (
    <main>
      <AuthenticationForm
        onRegister={async (email, password) => {
          await registerAccount(authentication, email, password);
        }}
        onSignIn={async (email, password) => {
          await signIn(authentication, email, password);
        }}
      />
    </main>
  );
}
