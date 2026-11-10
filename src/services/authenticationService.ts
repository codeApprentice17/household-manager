import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
  type UserCredential,
} from "firebase/auth";

export function registerAccount(
  authentication: Auth,
  email: string,
  password: string,
): Promise<UserCredential> {
  return createUserWithEmailAndPassword(authentication, email, password);
}

export function signIn(
  authentication: Auth,
  email: string,
  password: string,
): Promise<UserCredential> {
  return signInWithEmailAndPassword(authentication, email, password);
}

export function signOut(authentication: Auth): Promise<void> {
  return firebaseSignOut(authentication);
}
