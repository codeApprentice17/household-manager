// Connects the app to Firebase. Does nothing while firebase-config.js holds no project.
import { firebaseConfig } from "./firebase-config.js";
import { startCloud } from "./cloud.js";
import { OWNER_KEY } from "./sync.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";

async function firebaseBackend(config) {
  const [app, auth, store] = await Promise.all(["app", "auth", "firestore"].map((part) => import(`${SDK}firebase-${part}.js`)));
  const firebase = app.initializeApp(config);
  const session = auth.getAuth(firebase);
  const database = store.getFirestore(firebase);
  const collection = (userId, name) => store.collection(database, "users", userId, name);

  return {
    onUser: (callback) => auth.onAuthStateChanged(session, callback),
    signIn: (email, password) => auth.signInWithEmailAndPassword(session, email, password),
    signUp: (email, password) => auth.createUserWithEmailAndPassword(session, email, password),
    sendVerification: () => auth.sendEmailVerification(session.currentUser),
    // Asks the server again whether the address has been verified
    refresh: async () => {
      const user = session.currentUser;
      if (user) {
        await user.reload();
        // The database rules read this from the token, which has to be issued again
        if (user.emailVerified) {
          await user.getIdToken(true);
        }
      }
      return user;
    },
    signOut: () => auth.signOut(session),
    watch: (userId, name, callback) =>
      store.onSnapshot(
        collection(userId, name),
        { includeMetadataChanges: true },
        (snapshot) => {
          // A cached snapshot can be empty or partial, and must not replace what is on the device
          if (!snapshot.metadata.fromCache) {
            callback(snapshot.docs.map((doc) => doc.data()));
          }
        },
        (error) => console.warn("Could not read from the cloud:", error)
      ),
    write: (userId, name, id, entry) => {
      const reference = store.doc(collection(userId, name), id);
      return entry ? store.setDoc(reference, entry) : store.deleteDoc(reference);
    }
  };
}

if (firebaseConfig) {
  firebaseBackend(firebaseConfig).then(startCloud, (error) => {
    console.warn("Cloud sync is unavailable:", error);
    // Without the library a new device cannot sign in; a signed-in one keeps working from its own copy
    if (!localStorage.getItem(OWNER_KEY)) {
      document.querySelector("main").replaceChildren("Connect to the internet and reload to sign in.");
    }
  });
}
