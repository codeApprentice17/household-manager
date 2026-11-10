import {
  connectFirestoreEmulator,
  getFirestore,
} from "firebase/firestore";

import { firebaseApp } from "./firebase";

const database = getFirestore(firebaseApp);

const shouldUseFirestoreEmulator =
  import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATOR !== "false";

if (shouldUseFirestoreEmulator) {
  connectFirestoreEmulator(database, "127.0.0.1", 8080);
}

export const firestore = database;
