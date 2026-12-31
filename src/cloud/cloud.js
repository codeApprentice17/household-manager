// Sign-in gate and syncing, for whatever backend it is given
import { OWNER_KEY, ACCOUNT_KEY, NAME_KEY } from "../data/keys.js";
import { element } from "../ui/dom.js";
import {
  LISTS, PERSONAL_LISTS, isPersonal, setSynced, pendingChanges, onChange, confirmChange, applyRemote, claimDevice, claimPersonal, forgetLocalData
} from "./sync.js";
import { createHouseholdPanel } from "./household.js";
import { createProfilePanel } from "./account.js";
import { addDueChargesAndSay, addDueIncomeAndSay } from "../ui/notices.js";
import { announceAddedFoods } from "../ui/added-foods.js";
import { showToast } from "../ui/toast.js";
import { isPractising } from "../data/practice.js";
import { migratePantryFoods } from "../data/food-migration.js";

// The signed-in person's display name, kept for the pages to mark what they add
function rememberName(name) {
  if (name) {
    localStorage.setItem(NAME_KEY, name);
  } else {
    localStorage.removeItem(NAME_KEY);
  }
}

const AUTH_ERRORS = {
  "auth/network-request-failed": "No connection. Connect to the internet and try again.",
  "auth/email-already-in-use": "There is already an account for that email. Sign in instead.",
  "auth/invalid-email": "That does not look like an email address.",
  "auth/weak-password": "Choose a longer password, at least 6 characters.",
  "auth/password-does-not-meet-requirements": "That password does not meet the requirements. Try a longer one.",
  "auth/operation-not-allowed": "Creating accounts is turned off.",
  "auth/admin-restricted-operation": "Creating accounts is turned off.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again."
};

// The only codes that mean the email or password itself was not right
const WRONG_DETAILS = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"];

// Anything unexpected is named by its code, so that it can be looked into rather than put down to a typing mistake
const unexpected = (what, error) => `${what} Try again shortly.${error?.code ? ` (${error.code})` : ""}`;

// Our emails often land in spam, so wherever one is waited for this stays on show rather than going with the next message
const spamNote = (id, hidden = false) =>
  element(
    "p",
    { id, className: "email-note", hidden },
    element("strong", {}, "Check your spam or junk folder."),
    " Our emails often end up there, and can take a few minutes to arrive."
  );

// One form for both signing in and creating an account
function createLoginForm(backend, afterSignUp) {
  const email = element("input", { id: "login-email", type: "email", autocomplete: "username", required: true });
  const password = element("input", { id: "login-password", type: "password", required: true });
  const repeat = element("input", { id: "login-repeat", type: "password", autocomplete: "new-password" });
  const repeatLabel = element("label", {}, "Repeat password", repeat);
  const heading = element("h1");
  const message = element("p", { id: "login-message" });
  message.setAttribute("role", "alert");
  const resetNote = spamNote("login-spam-note", true);
  const button = element("button", { type: "submit" });
  const toggle = element("button", { id: "login-toggle", type: "button", className: "link-button" });
  const forgot = element("button", { id: "login-forgot", type: "button", className: "link-button" }, "Forgot password?");
  const form = element(
    "form",
    { id: "login-form", className: "container" },
    heading,
    element("label", {}, "Email", email),
    element("label", {}, "Password", password),
    repeatLabel,
    button,
    message,
    resetNote,
    forgot,
    toggle
  );

  let creating = false;
  function setMode(create) {
    creating = create;
    heading.textContent = create ? "Create account" : "Sign in";
    button.textContent = create ? "Create account" : "Sign in";
    toggle.textContent = create ? "I already have an account" : "Create an account";
    password.autocomplete = create ? "new-password" : "current-password";
    repeatLabel.hidden = !create;
    forgot.hidden = create;
    repeat.required = create;
    repeat.value = "";
    message.textContent = "";
    resetNote.hidden = true;
  }
  setMode(false);
  toggle.addEventListener("click", () => setMode(!creating));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    message.textContent = "";
    if (creating && password.value !== repeat.value) {
      message.textContent = "The passwords do not match.";
      return;
    }
    button.disabled = true;
    try {
      if (creating) {
        await backend.signUp(email.value, password.value);
        form.reset();
        setMode(false);
        await afterSignUp();
      } else {
        await backend.signIn(email.value, password.value);
        form.reset();
      }
    } catch (error) {
      message.textContent =
        AUTH_ERRORS[error?.code] ??
        (!creating && WRONG_DETAILS.includes(error?.code)
          ? "Could not sign in. Check the email and password."
          : unexpected(creating ? "Could not create the account." : "Could not sign in.", error));
    }
    button.disabled = false;
  });

  forgot.addEventListener("click", async () => {
    const address = email.value.trim();
    if (!address) {
      message.textContent = "Enter your email above, then choose Forgot password?";
      email.focus();
      return;
    }
    forgot.disabled = true;
    message.textContent = "";
    // Worded the same whether or not there is an account, so that the form does not reveal who has one
    const sent = `If there is an account for ${address}, we have emailed it a link to set a new password.`;
    const saySent = () => {
      message.textContent = sent;
      resetNote.hidden = false;
    };
    try {
      await backend.resetPassword(address);
      saySent();
    } catch (error) {
      if (error?.code === "auth/user-not-found") {
        saySent();
      } else {
        message.textContent = AUTH_ERRORS[error?.code] ?? unexpected("Could not send the email.", error);
      }
    }
    forgot.disabled = false;
  });
  return form;
}

// Shown to someone who is signed in but has not yet proved the email address is theirs
function createVerifyPanel(backend, onChecked) {
  const about = element("p", { id: "verify-about" });
  const message = element("p", { id: "verify-message" });
  message.setAttribute("role", "status");
  const check = element("button", { id: "verify-check", type: "button" }, "I've verified, continue");
  const send = element("button", { id: "verify-send", type: "button" }, "Send email");
  const leave = element("button", { id: "verify-leave", type: "button", className: "link-button" }, "Use a different account");
  const panel = element(
    "section",
    { id: "verify-panel", className: "container", hidden: true },
    element("h1", {}, "Verify your email"),
    about,
    spamNote("verify-spam-note"),
    check,
    send,
    message,
    leave
  );

  const run = (button, action, failure) =>
    button.addEventListener("click", async () => {
      button.disabled = true;
      message.textContent = "";
      try {
        await action();
      } catch (error) {
        message.textContent = AUTH_ERRORS[error?.code] ?? failure;
      }
      button.disabled = false;
    });

  async function sendEmail() {
    await backend.sendVerification();
    message.textContent = "Email sent. Check your inbox, and your spam or junk folder.";
  }

  run(send, sendEmail, "Could not send the email. Try again shortly.");
  run(
    check,
    async () => {
      const user = await backend.refresh();
      onChecked(user);
      if (user && !user.emailVerified) {
        message.textContent = "Not verified yet. Open the link in the email first. If you cannot find it, look in your spam or junk folder.";
      }
    },
    "Could not check. Try again shortly."
  );
  run(leave, () => backend.signOut(), "Could not sign out.");

  return {
    panel,
    show(email) {
      about.textContent = `Open the link we email to ${email}, then continue. If you have no email from us, choose Send email.`;
    },
    async sendFirstEmail() {
      try {
        await sendEmail();
      } catch {
        message.textContent = "Could not send the email. Choose Send email to try again.";
      }
    }
  };
}

export function startCloud(backend) {
  const verify = createVerifyPanel(backend, (user) => handleUser(user));
  const form = createLoginForm(backend, () => verify.sendFirstEmail());
  const signOut = element("button", { id: "sign-out", type: "button", hidden: true }, "Sign out");
  document.body.prepend(form, verify.panel);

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
      const [name, id] = path.split("/");
      // The person's own lists go to their own space, even while a household's is the one on show
      const space = isPersonal(name) ? account?.uid : userId;
      if (!space) {
        continue;
      }
      sending.add(attempt);
      backend
        .write(space, name, id, entry)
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
    localStorage.removeItem(ACCOUNT_KEY);
    window.location.reload();
  });

  let account = null;
  // Counts sign-in changes, so that a slow answer about an earlier account is ignored
  let turn = 0;

  function stopSyncing() {
    stopWatching.forEach((stop) => stop());
    stopWatching = [];
    userId = null;
    setSynced(false);
  }

  // Shows and syncs the lists of one account: the person's own, or their household's
  function useSpace(space) {
    if (userId === space) {
      return;
    }
    stopSyncing();
    userId = space;
    // Only the first sign-in on a device, so it is worth saying. Taking it back would mean deleting it from the account.
    if (claimDevice(space)) {
      showToast("Saved what was on this device to your account.");
    }
    claimPersonal(account.uid);
    localStorage.setItem(ACCOUNT_KEY, account.uid);
    showGate(false);
    signOut.hidden = false;
    profile.show(account);
    // The household is shown once it has been looked up
    window.dispatchEvent(new window.Event("storage"));
    flush();
    // Charges are worked out only from the server's latest copy, so that a device left behind
    // cannot bring back a deleted subscription
    const waiting = new Set(Object.keys(LISTS));
    // Everything has been read once the household's lists and the person's own have each arrived
    const arrived = new Set();
    const total = Object.keys(LISTS).length + Object.keys(PERSONAL_LISTS).length;
    const arrive = (key) => {
      arrived.add(key);
      if (arrived.size === total) {
        setSynced(true);
        // During a tutorial the lists are practice ones. This is done the next time a page is opened.
        if (isPractising()) {
          return;
        }
        // Only once everything has been read, so that foods made on another device are not made twice
        migratePantryFoods(({ foods, itemIds, filled }) => {
          announceAddedFoods(foods, itemIds);
          if (filled > 0) {
            showToast(`Added nutrition from your pantry to ${filled} ${filled === 1 ? "food" : "foods"}.`);
          }
        });
      }
    };
    stopWatching = Object.entries(LISTS).map(([key, name]) =>
      backend.watch(
        space,
        name,
        (entries) => {
          applyRemote(key, entries);
          arrive(key);
          waiting.delete(key);
          if (waiting.size === 0 && !isPractising()) {
            addDueChargesAndSay();
            addDueIncomeAndSay();
          }
          // The pages redraw on this event
          window.dispatchEvent(new window.Event("storage"));
        },
        // Being removed from a household shows up as a refusal to read
        () => space !== account?.uid && lookUp()
      )
    );
    // The person's own lists are always read from their own space
    stopWatching.push(...Object.entries(PERSONAL_LISTS).map(([key, name]) =>
      backend.watch(
        account.uid,
        name,
        (entries) => {
          applyRemote(key, entries);
          arrive(key);
          window.dispatchEvent(new window.Event("storage"));
        },
        () => {}
      )
    ));
  }

  async function lookUp() {
    const user = account;
    const asked = turn;
    if (!user) {
      return;
    }
    try {
      const info = await backend.getHousehold(user);
      if (asked !== turn) {
        return;
      }
      // Someone may have been taken off the household's list, which changes everything they see
      if (userId && userId !== user.uid && !info.joined) {
        showToast("You are no longer in that household. Showing your own lists.");
      }
      useSpace(info.joined?.id ?? user.uid);
      household.show(user.email, info);
      household.panel.hidden = false;
      // Every page says when an invitation is waiting on the Account page
      const waiting = info.joined ? 0 : info.invitations.length;
      announce(waiting);
    } catch (error) {
      console.warn("Could not look up the household:", error);
      if (asked !== turn) {
        return;
      }
      // With nothing on the device yet, the person's own lists are a safe place to start
      if (!userId && !localStorage.getItem(OWNER_KEY)) {
        useSpace(user.uid);
      }
      household.panel.hidden = false;
      household.fail("Could not load your household. Check your connection.");
    }
  }

  async function change(action) {
    if (pendingChanges().length > 0) {
      throw Object.assign(new Error("unsynced"), { userMessage: "Wait until your latest changes have reached the cloud, then try again." });
    }
    await action();
    await lookUp();
  }

  const household = createHouseholdPanel({
    setMembers: async (members) => {
      await backend.setMembers(account, members);
      await lookUp();
    },
    join: (id) => change(() => backend.join(account, id)),
    leave: (id) => change(() => backend.leave(account, id))
  });
  const profile = createProfilePanel(backend, (name) => rememberName(name));
  // Only the Account page has somewhere to put these
  // The panels the pages add themselves (such as the features) stay between the household and Sign out
  const accountSlot = document.querySelector("#account");
  accountSlot?.prepend(profile.panel, household.panel);
  accountSlot?.append(signOut);

  // An invitation shows on the Account tab, whichever page is open
  function announce(invitations) {
    const tab = document.querySelector('.tab-bar a[href="account.html"]');
    if (!tab) {
      return;
    }
    if (invitations) {
      tab.dataset.badge = String(invitations);
      tab.setAttribute("aria-label", `Account, ${invitations} invitation${invitations === 1 ? "" : "s"}`);
    } else {
      delete tab.dataset.badge;
      tab.removeAttribute("aria-label");
    }
  }
  window.addEventListener("online", lookUp);

  function handleUser(user) {
    turn += 1;
    stopSyncing();
    household.reset();
    profile.reset();
    announce(0);
    // Nothing is shown, uploaded or downloaded for an address that is not verified
    const unverified = Boolean(user) && !user.emailVerified;
    account = user && !unverified ? user : null;
    rememberName(account?.displayName);
    showGate(true);
    form.hidden = unverified;
    verify.panel.hidden = !unverified;
    if (unverified) {
      verify.show(user.email);
    }
    signOut.hidden = true;
    if (!account) {
      return;
    }

    // What this device already holds is shown at once; the household is checked afterwards
    const held = localStorage.getItem(OWNER_KEY);
    if (held && (held === account.uid || localStorage.getItem(ACCOUNT_KEY) === account.uid)) {
      useSpace(held);
    }
    lookUp();
  }

  backend.onUser(handleUser);
}
