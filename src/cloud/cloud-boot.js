// Connects the app to Firebase. Does nothing while firebase-config.js holds no project.
import { OWNER_KEY } from "../data/keys.js";
import { firebaseConfig } from "./firebase-config.js";
import { startCloud } from "./cloud.js";
import { freshenToken } from "./token.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";

async function firebaseBackend(config) {
  const [app, auth, store] = await Promise.all(["app", "auth", "firestore"].map((part) => import(`${SDK}firebase-${part}.js`)));
  const firebase = app.initializeApp(config);
  const session = auth.getAuth(firebase);
  const database = store.getFirestore(firebase);
  // Set only by the end-to-end test, which runs against the local emulators
  if (config.emulators) {
    auth.connectAuthEmulator(session, "http://127.0.0.1:9099", { disableWarnings: true });
    store.connectFirestoreEmulator(database, "127.0.0.1", 8080);
  }
  const collection = (userId, name) => store.collection(database, "users", userId, name);
  const householdDoc = (ownerId) => store.doc(database, "households", ownerId);
  // Which household, if any, this account has chosen to join
  const choiceDoc = (userId) => store.doc(database, "users", userId, "profile", "household");

  async function getHousehold(user) {
    const [choice, own, listed] = await Promise.all([
      store.getDocFromServer(choiceDoc(user.uid)),
      store.getDocFromServer(householdDoc(user.uid)),
      store.getDocsFromServer(store.query(store.collection(database, "households"), store.where("members", "array-contains", user.email)))
    ]);
    const invitations = listed.docs.filter((doc) => doc.id !== user.uid).map((doc) => ({ id: doc.id, owner: doc.data().owner }));
    return {
      joined: invitations.find((invitation) => invitation.id === choice.data()?.id) ?? null,
      invitations,
      members: own.data()?.members ?? []
    };
  }

  // Counts sign-in changes, so that one overtaken while its token was being replaced is dropped
  let change = 0;

  return {
    onUser: (callback) => auth.onAuthStateChanged(session, async (user) => {
      const asked = ++change;
      await freshenToken(user);
      if (asked === change) callback(user);
    }),
    signIn: (email, password) => auth.signInWithEmailAndPassword(session, email, password),
    signUp: (email, password) => auth.createUserWithEmailAndPassword(session, email, password),
    resetPassword: (email) => auth.sendPasswordResetEmail(session, email),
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
    updateName: (displayName) => auth.updateProfile(session.currentUser, { displayName }),
    // Firebase wants the current password again before it will change it
    changePassword: async (current, next) => {
      const user = session.currentUser;
      await auth.reauthenticateWithCredential(user, auth.EmailAuthProvider.credential(user.email, current));
      await auth.updatePassword(user, next);
    },
    getHousehold,
    setMembers: (user, members) => store.setDoc(householdDoc(user.uid), { owner: user.email, members }),
    join: (user, ownerId) => store.setDoc(choiceDoc(user.uid), { id: ownerId }),
    leave: async (user, ownerId) => {
      await store.updateDoc(householdDoc(ownerId), { members: store.arrayRemove(user.email) });
      await store.deleteDoc(choiceDoc(user.uid));
    },
    watch: (userId, name, callback, refused) =>
      store.onSnapshot(
        collection(userId, name),
        { includeMetadataChanges: true },
        (snapshot) => {
          // A cached snapshot can be empty or partial, and must not replace what is on the device
          if (!snapshot.metadata.fromCache) {
            callback(snapshot.docs.map((doc) => doc.data()));
          }
        },
        (error) => {
          console.warn("Could not read from the cloud:", error);
          refused?.();
        }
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
