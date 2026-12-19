// Sign-in gate and syncing. Does nothing until a Firebase project is set in firebase-config.js.
import { firebaseConfig } from "./firebase-config.js";
import { LISTS, OWNER_KEY, pendingChanges, onChange, confirmChange, applyRemote, claimDevice, forgetLocalData } from "./sync.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function createLoginForm(backend) {
  const email = element("input", { id: "login-email", type: "email", autocomplete: "username", required: true });
  const password = element("input", { id: "login-password", type: "password", autocomplete: "current-password", required: true });
  const message = element("p", { id: "login-message" });
  message.setAttribute("role", "alert");
  const button = element("button", { type: "submit" }, "Sign in");
  const form = element(
    "form",
    { id: "login-form", className: "container" },
    element("h1", {}, "Sign in"),
    element("label", {}, "Email", email),
    element("label", {}, "Password", password),
    button,
    message
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    button.disabled = true;
    try {
      await backend.signIn(email.value, password.value);
      form.reset();
    } catch (error) {
      message.textContent =
        error?.code === "auth/network-request-failed"
          ? "No connection. Connect to the internet to sign in."
          : "Could not sign in. Check the email and password.";
    }
    button.disabled = false;
  });
  return form;
}

export function startCloud(backend) {
  const form = createLoginForm(backend);
  const signOut = element("button", { id: "sign-out", type: "button", hidden: true }, "Sign out");
  document.body.prepend(form);
  document.querySelector("main").append(signOut);

  // Someone already signed in on this device sees their data at once, even without a connection
  const showGate = (show) => document.body.classList.toggle("signed-out", show);
  showGate(!localStorage.getItem(OWNER_KEY));

  let userId = null;
  let stopWatching = [];
  const sending = new Set();

  function flush() {
    if (!userId) {
      return;
    }
    for (const [path, entry] of pendingChanges()) {
      const attempt = `${path} ${JSON.stringify(entry)}`;
      if (sending.has(attempt)) {
        continue;
      }
      sending.add(attempt);
      const [name, id] = path.split("/");
      backend
        .write(userId, name, id, entry)
        .then(() => confirmChange(path, entry))
        // It stays in the outbox and is tried again the next time
        .catch((error) => console.warn("Could not save to the cloud:", error))
        .finally(() => sending.delete(attempt));
    }
  }

  onChange(flush);
  window.addEventListener("online", flush);

  signOut.addEventListener("click", async () => {
    if (pendingChanges().length > 0 && !window.confirm("Some changes have not reached the cloud yet and will be lost. Sign out anyway?")) {
      return;
    }
    await backend.signOut();
    forgetLocalData();
    window.location.reload();
  });

  backend.onUser((user) => {
    stopWatching.forEach((stop) => stop());
    stopWatching = [];
    userId = user?.uid ?? null;
    showGate(!userId);
    signOut.hidden = !userId;
    if (!userId) {
      return;
    }

    claimDevice(userId);
    window.dispatchEvent(new window.Event("storage"));
    flush();
    stopWatching = Object.entries(LISTS).map(([key, name]) =>
      backend.watch(userId, name, (entries) => {
        applyRemote(key, entries);
        // The pages redraw on this event
        window.dispatchEvent(new window.Event("storage"));
      })
    );
  });
}

async function firebaseBackend(config) {
  const [app, auth, store] = await Promise.all(["app", "auth", "firestore"].map((part) => import(`${SDK}firebase-${part}.js`)));
  const firebase = app.initializeApp(config);
  const session = auth.getAuth(firebase);
  const database = store.getFirestore(firebase);
  const collection = (userId, name) => store.collection(database, "users", userId, name);

  return {
    onUser: (callback) => auth.onAuthStateChanged(session, callback),
    signIn: (email, password) => auth.signInWithEmailAndPassword(session, email, password),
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
