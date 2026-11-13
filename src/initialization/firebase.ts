import { getApp, getApps, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
} from "firebase/auth";

const isDevelopment = import.meta.env.DEV;

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ??
    (isDevelopment ? "demo-api-key" : undefined),
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ??
    (isDevelopment ? "localhost" : undefined),
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ??
    (isDevelopment ? "demo-household-manager" : undefined),
};

if (
  !firebaseConfig.apiKey ||
  !firebaseConfig.authDomain ||
  !firebaseConfig.projectId
) {
  throw new Error(
    "Firebase configuration is missing. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID.",
  );
}

export const firebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const authentication = getAuth(firebaseApp);

const shouldUseAuthEmulator =
  isDevelopment && import.meta.env.VITE_USE_FIREBASE_EMULATOR !== "false";

if (shouldUseAuthEmulator) {
  connectAuthEmulator(authentication, "http://127.0.0.1:9099", {
    disableWarnings: true,
  });
}
