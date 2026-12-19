// Sharing data between accounts. A household is named after the account that invited the others:
// its members read and write that account's lists, and their own lists are left as they are.
const MAX_MEMBERS = 20;

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

// "actions" are what the buttons do; "show" redraws the panel for what was looked up
export function createHouseholdPanel(actions) {
  const toggle = element("button", { id: "household-toggle", type: "button", hidden: true }, "Household");
  const content = element("div", { id: "household-content" });
  const message = element("p", { id: "household-message" });
  message.setAttribute("role", "status");
  const panel = element("section", { id: "household-panel", hidden: true }, element("h2", {}, "Household"), content, message);
  toggle.setAttribute("aria-controls", "household-panel");
  toggle.setAttribute("aria-expanded", "false");

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) {
      message.textContent = "";
      actions.reload();
    }
  });

  async function run(action) {
    message.textContent = "";
    try {
      await action();
    } catch (error) {
      message.textContent = error?.userMessage ?? "That did not work. Check your connection and try again.";
    }
  }

  function button(text, label, action) {
    const node = element("button", { type: "button" }, text);
    node.setAttribute("aria-label", label);
    node.addEventListener("click", () => run(action));
    return node;
  }

  let typed = "";

  function inviteForm(email, members) {
    const input = element("input", { id: "household-email", type: "email", autocomplete: "off", required: true, value: typed });
    input.addEventListener("input", () => (typed = input.value));
    const form = element("form", { id: "household-invite" }, element("label", {}, "Invite by email", input), element("button", { type: "submit" }, "Invite"));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const invited = input.value.trim().toLowerCase();
      run(async () => {
        if (invited === email || members.includes(invited)) {
          message.textContent = "That person is already in your household.";
          return;
        }
        if (members.length >= MAX_MEMBERS) {
          message.textContent = `A household can have up to ${MAX_MEMBERS} invited people.`;
          return;
        }
        await actions.setMembers([...members, invited]);
        typed = "";
        input.value = "";
        message.textContent = `Invited ${invited}. No email is sent: ask them to sign in with that address, open Household and choose Join.`;
      });
    });
    return form;
  }

  function show(email, { joined, invitations, members }) {
    toggle.textContent = !joined && invitations.length > 0 ? `Household (${invitations.length} invitation${invitations.length === 1 ? "" : "s"})` : "Household";

    if (joined) {
      content.replaceChildren(
        element("p", {}, `You are sharing ${joined.owner}'s household. What you see here is shared with everyone in it.`),
        button("Leave household", "Leave household", async () => {
          if (window.confirm("Leave this household? You will see your own data again.")) {
            await actions.leave(joined.id);
          }
        })
      );
      return;
    }

    const parts = [];
    // Someone who has invited people keeps to their own household
    if (members.length === 0) {
      for (const invitation of invitations) {
        parts.push(
          element(
            "p",
            {},
            `${invitation.owner} invited you. `,
            button("Join", `Join ${invitation.owner}'s household`, async () => {
              if (
                window.confirm(
                  `Join ${invitation.owner}'s household? You will see and change their shopping list, history, pantry, recipes, budgets and recurring purchases. Your own are hidden until you leave.`
                )
              ) {
                await actions.join(invitation.id);
              }
            })
          )
        );
      }
    }

    parts.push(element("p", {}, "People you invite can see and change your shopping list, history, pantry, recipes, budgets and recurring purchases."));
    if (members.length > 0) {
      parts.push(
        element(
          "ul",
          { id: "household-members" },
          ...members.map((member) =>
            element(
              "li",
              {},
              element("span", {}, member),
              button("Remove", `Remove ${member}`, () => actions.setMembers(members.filter((other) => other !== member)))
            )
          )
        )
      );
    }
    parts.push(inviteForm(email, members));
    content.replaceChildren(...parts);
  }

  return {
    toggle,
    panel,
    show,
    fail(text) {
      message.textContent = text;
    },
    reset() {
      toggle.hidden = true;
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      content.replaceChildren();
      message.textContent = "";
      typed = "";
    }
  };
}
