// The profile part of the Account page: who is signed in, their display name and their password
function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

const PASSWORD_ERRORS = {
  "auth/invalid-credential": "Your current password is not right.",
  "auth/wrong-password": "Your current password is not right.",
  "auth/weak-password": "Choose a longer password, at least 6 characters.",
  "auth/password-does-not-meet-requirements": "That password does not meet the requirements. Try a longer one.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "No connection. Connect to the internet and try again."
};

export function createProfilePanel(backend, onRename) {
  const email = element("p", { id: "profile-email" });

  const name = element("input", { id: "profile-name", type: "text", autocomplete: "name", maxLength: 80 });
  const nameMessage = element("p", { id: "profile-name-message" });
  nameMessage.setAttribute("role", "status");
  const nameButton = element("button", { type: "submit" }, "Save name");
  const nameForm = element("form", { id: "profile-name-form" }, element("label", {}, "Display name", name), nameButton, nameMessage);

  const field = (id, autocomplete) => element("input", { id, type: "password", autocomplete, required: true });
  const current = field("password-current", "current-password");
  const next = field("password-new", "new-password");
  const repeat = field("password-repeat", "new-password");
  const passwordMessage = element("p", { id: "password-message" });
  passwordMessage.setAttribute("role", "status");
  const passwordButton = element("button", { type: "submit" }, "Change password");
  const passwordForm = element(
    "form",
    { id: "password-form" },
    element("label", {}, "Current password", current),
    element("label", {}, "New password", next),
    element("label", {}, "Repeat new password", repeat),
    passwordButton,
    passwordMessage
  );

  const panel = element(
    "section",
    { id: "profile-panel", hidden: true },
    element("h2", {}, "Profile"),
    email,
    nameForm,
    element("h2", {}, "Password"),
    passwordForm
  );

  nameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    nameButton.disabled = true;
    nameMessage.textContent = "";
    try {
      await backend.updateName(name.value.trim());
      onRename(name.value.trim());
      nameMessage.textContent = "Saved.";
    } catch {
      nameMessage.textContent = "Could not save the name. Check your connection.";
    }
    nameButton.disabled = false;
  });

  passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    passwordMessage.textContent = "";
    if (!current.value || !next.value) {
      passwordMessage.textContent = "Enter your current password and a new one.";
      return;
    }
    if (next.value !== repeat.value) {
      passwordMessage.textContent = "The new passwords do not match.";
      return;
    }
    passwordButton.disabled = true;
    try {
      await backend.changePassword(current.value, next.value);
      passwordForm.reset();
      passwordMessage.textContent = "Password changed.";
    } catch (error) {
      passwordMessage.textContent = PASSWORD_ERRORS[error?.code] ?? "Could not change the password. Try again shortly.";
    }
    passwordButton.disabled = false;
  });

  return {
    panel,
    show(user) {
      email.textContent = `Signed in as ${user.email}`;
      name.value = user.displayName ?? "";
      panel.hidden = false;
    },
    // Nothing of one account stays on the page for the next
    reset() {
      panel.hidden = true;
      nameForm.reset();
      passwordForm.reset();
      email.textContent = nameMessage.textContent = passwordMessage.textContent = "";
    }
  };
}
