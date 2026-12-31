// Sharing data between accounts. A household is named after the account that invited the others:
// its members read and write that account's lists, and their own lists are left as they are.
import { element } from "../ui/dom.js";

const MAX_MEMBERS = 20;

// "actions" are what the buttons do; "show" redraws the panel for what was looked up
export function createHouseholdPanel(actions) {
  const content = element("div", { id: "household-content" });
  const message = element("p", { id: "household-message" });
  message.setAttribute("role", "status");
  const panel = element("section", { id: "household-panel", hidden: true }, element("h2", {}, "Household"), content, message);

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
    // Said before adding anyone, because "invite" alone suggests the app emails them, and it does not
    const hint = element("p", { id: "household-invite-hint", className: "hint" }, "The app does not email them. After you add them, tell them to sign in with this address, open Account and choose Join.");
    input.setAttribute("aria-describedby", hint.id);
    const form = element(
      "form",
      { id: "household-invite" },
      element("label", {}, "Household member's email", input),
      hint,
      element("button", { type: "submit" }, "Add member")
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const invited = input.value.trim().toLowerCase();
      run(async () => {
        if (invited === email || members.includes(invited)) {
          message.textContent = "That person is already in your household.";
          return;
        }
        if (members.length >= MAX_MEMBERS) {
          message.textContent = `A household can have up to ${MAX_MEMBERS} added people.`;
          return;
        }
        await actions.setMembers([...members, invited]);
        typed = "";
        input.value = "";
        message.textContent = `Added ${invited}. No email is sent: tell them to sign in with that address, open Account and choose Join.`;
      });
    });
    return form;
  }

  function show(email, { joined, invitations, members }) {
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
            `${invitation.owner} added you to their household. `,
            button("Join", `Join ${invitation.owner}'s household`, async () => {
              if (
                window.confirm(
                  `Join ${invitation.owner}'s household? You will see and change their shopping list, history, pantry, recipes, foods, budgets, income, meal plan and recurring purchases. Your own are hidden until you leave. What you log under Nutrition stays yours alone.`
                )
              ) {
                await actions.join(invitation.id);
              }
            })
          )
        );
      }
    }

    parts.push(element("p", {}, "People you add can see and change your shopping list, history, pantry, recipes, foods, budgets, income, meal plan and recurring purchases. What each person logs under Nutrition stays their own."));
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
    panel,
    show,
    fail(text) {
      message.textContent = text;
    },
    reset() {
      panel.hidden = true;
      content.replaceChildren();
      message.textContent = "";
      typed = "";
    }
  };
}
