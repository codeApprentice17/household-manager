import { useState, type FormEvent } from "react";

interface AuthenticationFormProps {
  onRegister: (email: string, password: string) => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
}

type AuthenticationMode = "sign-in" | "register";

function getAuthenticationErrorMessage(
  error: unknown,
  mode: AuthenticationMode,
): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : undefined;

  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Email or password is incorrect.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Sign in instead.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/network-request-failed":
      return "Unable to connect. Check your internet connection and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a little and try again.";
    default:
      return mode === "register"
        ? "Unable to create your account. Please try again."
        : "Unable to sign in. Please try again.";
  }
}

export function AuthenticationForm({
  onRegister,
  onSignIn,
}: AuthenticationFormProps) {
  const [mode, setMode] = useState<AuthenticationMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isRegistration = mode === "register";

  function switchMode(nextMode: AuthenticationMode) {
    setMode(nextMode);
    setPassword("");
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isRegistration) {
        await onRegister(email.trim(), password);
      } else {
        await onSignIn(email.trim(), password);
      }
    } catch (error) {
      setErrorMessage(getAuthenticationErrorMessage(error, mode));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="authentication-heading">
      <h1 id="authentication-heading">
        {isRegistration ? "Create account" : "Sign in"}
      </h1>

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="authentication-email">Email</label>
          <input
            autoComplete="email"
            disabled={isSubmitting}
            id="authentication-email"
            name="email"
            onChange={(event) => {
              setEmail(event.target.value);
              setErrorMessage(null);
            }}
            required
            type="email"
            value={email}
          />
        </div>

        <div>
          <label htmlFor="authentication-password">Password</label>
          <input
            autoComplete={isRegistration ? "new-password" : "current-password"}
            disabled={isSubmitting}
            id="authentication-password"
            minLength={isRegistration ? 6 : undefined}
            name="password"
            onChange={(event) => {
              setPassword(event.target.value);
              setErrorMessage(null);
            }}
            required
            type="password"
            value={password}
          />
        </div>

        {errorMessage && <p role="alert">{errorMessage}</p>}

        <button disabled={isSubmitting} type="submit">
          {isSubmitting
            ? isRegistration
              ? "Creating account…"
              : "Signing in…"
            : isRegistration
              ? "Create account"
              : "Sign in"}
        </button>
      </form>

      <p>
        {isRegistration ? "Already have an account?" : "New to Household Manager?"}
        {" "}
        <button
          disabled={isSubmitting}
          onClick={() => switchMode(isRegistration ? "sign-in" : "register")}
          type="button"
        >
          {isRegistration ? "Sign in instead" : "Create an account"}
        </button>
      </p>
    </section>
  );
}
