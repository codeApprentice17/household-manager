import { expect, test, type Page } from "@playwright/test";

function createTestEmail(label: string): string {
  return `household-manager-${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
}

async function register(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("HouseholdTest123!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Purchases" })).toBeVisible();
}

test("registers, creates a purchase, isolates users, signs out, and restores persisted history", async ({
  page,
}) => {
  const firstEmail = createTestEmail("owner");
  const secondEmail = createTestEmail("other");
  const password = "HouseholdTest123!";
  const purchaseName = "E2E Test Apples";
  const purchaseDate = new Date();
  const localDate = `${purchaseDate.getFullYear()}-${String(purchaseDate.getMonth() + 1).padStart(2, "0")}-${String(purchaseDate.getDate()).padStart(2, "0")}`;

  await register(page, firstEmail);
  await expect(page.getByText("No purchases yet")).toBeVisible();

  await page.getByLabel("Item name").fill(purchaseName);
  await page.getByLabel("Price").fill("4.25");
  await page.getByLabel("Store").fill("E2E Market");
  await page.getByLabel("Purchase date").fill(localDate);
  await page.getByRole("button", { name: "Save purchase" }).click();

  await expect(page.getByRole("heading", { name: purchaseName, exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Purchase history" }).getByText("Price: 4.25", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Store: E2E Market")).toBeVisible();
  await expect(page.getByText(`Date: ${localDate}`)).toBeVisible();

  await page.getByRole("button", { name: `Add ${purchaseName} to shopping list` }).click();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);
  await page.reload();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await register(page, secondEmail);
  await expect(page.getByText("No purchases yet")).toBeVisible();
  await expect(page.getByRole("heading", { name: purchaseName, exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(purchaseName);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill(firstEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(
    page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: purchaseName, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Purchase history" }).getByText("Price: 4.25", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);
});


test("searches prior purchases and adds a matching result to the shopping list", async ({ page }) => {
  const email = createTestEmail("history-search");
  const today = new Date();
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  await register(page, email);

  for (const item of [
    { name: "E2E Search Milk", price: "3.49", store: "E2E Market" },
    { name: "E2E Search Bread", price: "2.79", store: "E2E Bakery" },
  ]) {
    await page.getByLabel("Item name").fill(item.name);
    await page.getByLabel("Price").fill(item.price);
    await page.getByLabel("Store").fill(item.store);
    await page.getByLabel("Purchase date").fill(localDate);
    await page.getByRole("button", { name: "Save purchase" }).click();
    await expect(page.getByRole("heading", { name: item.name })).toBeVisible();
  }

  const history = page.getByRole("region", { name: "Purchase history" });
  const search = page.getByRole("searchbox", { name: "Search purchase history" });
  await search.fill("  mILk ");

  await expect(history.getByRole("heading", { name: "E2E Search Milk" })).toBeVisible();
  await expect(history.getByRole("heading", { name: "E2E Search Bread" })).toHaveCount(0);
  await history.getByRole("button", { name: "Add E2E Search Milk to shopping list" }).click();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText("E2E Search Milk");
  await expect(history.getByRole("heading", { name: "E2E Search Milk" })).toBeVisible();

  await search.fill("not a real purchase");
  await expect(history.getByText('No purchases match "not a real purchase".')).toBeVisible();

  await search.fill("");
  await expect(history.getByRole("heading", { name: "E2E Search Milk" })).toBeVisible();
  await expect(history.getByRole("heading", { name: "E2E Search Bread" })).toBeVisible();
});

test("edits and deletes a purchase with cancel paths", async ({ page }) => {
  const email = createTestEmail("edit-delete");
  const originalName = "E2E Edit Delete Apples";
  const updatedName = "E2E Updated Apples";
  const purchaseDate = new Date();
  const localDate = `${purchaseDate.getFullYear()}-${String(purchaseDate.getMonth() + 1).padStart(2, "0")}-${String(purchaseDate.getDate()).padStart(2, "0")}`;

  await register(page, email);
  await page.getByLabel("Item name").fill(originalName);
  await page.getByLabel("Price").fill("4.25");
  await page.getByLabel("Store").fill("E2E Market");
  await page.getByLabel("Purchase date").fill(localDate);
  await page.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByRole("heading", { name: originalName })).toBeVisible();

  await page.getByRole("button", { name: `Edit ${originalName}` }).click();
  await expect(page.getByRole("heading", { name: "Edit purchase" })).toBeVisible();
  await expect(page.getByLabel("Price")).toHaveValue("4.25");
  await page.getByLabel("Item name").fill("Discarded edit");
  await page.getByRole("button", { name: "Cancel edit" }).click();
  await expect(page.getByRole("heading", { name: originalName })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Add a purchase" })).toBeVisible();

  await page.getByRole("button", { name: `Edit ${originalName}` }).click();
  await page.getByLabel("Item name").fill(updatedName);
  await page.getByLabel("Price").fill("4.75");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();
  await expect(page.getByRole("heading", { name: originalName })).toHaveCount(0);
  await expect(page.getByText("Price: 4.75")).toBeVisible();

  await page.getByRole("button", { name: `Delete ${updatedName}` }).click();
  await expect(page.getByRole("dialog")).toContainText("permanent");
  await page.getByRole("button", { name: "Cancel deletion" }).click();
  await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();

  await page.getByRole("button", { name: `Delete ${updatedName}` }).click();
  await page.getByRole("button", { name: "Delete purchase" }).click();
  await expect(page.getByText("No purchases yet")).toBeVisible();
});


test("keeps the purchases screen usable at a narrow mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, createTestEmail("mobile"));

  await expect(page.getByRole("banner")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Add a purchase" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Purchase history" }),
  ).toBeVisible();

  const documentWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(documentWidth).toBeLessThanOrEqual(390);
});


test("completes a planned item through the editable purchase form with cancellation and persistence", async ({
  page,
}) => {
  const email = createTestEmail("planned-completion");
  const plannedName = "E2E Planned Milk";
  const today = new Date();
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  await register(page, email);
  await page.getByLabel("Item name").fill(plannedName);
  await page.getByLabel("Price").fill("3.49");
  await page.getByLabel("Store").fill("E2E Market");
  await page.getByLabel("Purchase date").fill(localDate);
  await page.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByRole("heading", { name: plannedName })).toBeVisible();

  await page.getByRole("button", { name: `Add ${plannedName} to shopping list` }).click();
  await expect(page.getByRole("button", { name: `Mark ${plannedName} as purchased` })).toBeVisible();

  await page.getByRole("button", { name: `Mark ${plannedName} as purchased` }).click();
  await expect(page.getByRole("heading", { name: "Complete planned item" })).toBeVisible();
  await expect(page.getByLabel("Item name")).toHaveValue(plannedName);
  await expect(page.getByLabel("Price")).toHaveValue("3.49");
  await expect(page.getByLabel("Store")).toHaveValue("E2E Market");
  await expect(page.getByLabel("Purchase date")).toHaveValue(localDate);
  await page.getByLabel("Item name").fill("Whole milk");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: `Mark ${plannedName} as purchased` })).toBeVisible();
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: plannedName })).toBeVisible();

  await page.getByRole("button", { name: `Mark ${plannedName} as purchased` }).click();
  await page.getByLabel("Item name").fill("Whole milk");
  await page.getByLabel("Price").fill("4.25");
  await page.getByLabel("Store").fill("E2E Grocery");
  await page.getByLabel("Purchase date").fill(localDate);
  await page.getByRole("button", { name: "Mark as purchased" }).click();

  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(plannedName);
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: "Whole milk" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Purchase history" })).toContainText("Price: 4.25");
  await expect(page.getByRole("region", { name: "Purchase history" })).toContainText("Store: E2E Grocery");

  await page.reload();
  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(plannedName);
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: "Whole milk" })).toBeVisible();
});


test("shares existing purchases and planned items with an email-verified invited member", async ({ page }) => {
  const ownerEmail = createTestEmail("shared-owner");
  const memberEmail = createTestEmail("shared-member");
  const password = "HouseholdTest123!";
  const purchaseName = "E2E Shared Apples";
  const today = new Date();
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  await register(page, ownerEmail);
  await page.getByLabel("Item name").fill(purchaseName);
  await page.getByLabel("Price").fill("4.25");
  await page.getByLabel("Store").fill("Shared Market");
  await page.getByLabel("Purchase date").fill(localDate);
  await page.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByRole("heading", { name: purchaseName, exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Add ${purchaseName} to shopping list` }).click();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);

  await page.getByLabel("Their email address").fill(memberEmail);
  await page.getByRole("button", { name: "Create invitation link" }).click();
  const invitationLink = await page.getByLabel("Invitation link").inputValue();
  expect(invitationLink).toContain("householdInvite=");
  expect(invitationLink).toContain("invitation=");

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto(invitationLink);
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(memberEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Household access" })).toBeVisible();
  await page.getByRole("button", { name: "Send verification email" }).click();
  await expect(page.getByRole("status")).toContainText("Verification email sent");

  const oobCodesResponse = await page.request.get(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-household-manager/oobCodes",
  );
  expect(oobCodesResponse.ok()).toBeTruthy();
  const oobCodes = await oobCodesResponse.json() as {
    oobCodes: Array<{ email: string; requestType: string; oobCode: string }>;
  };
  const verificationCode = oobCodes.oobCodes.find(
    (entry) => entry.email === memberEmail && entry.requestType === "VERIFY_EMAIL",
  )?.oobCode;
  expect(verificationCode).toBeTruthy();

  const verificationResponse = await page.request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=fake-api-key",
    { data: { oobCode: verificationCode } },
  );
  expect(verificationResponse.ok()).toBeTruthy();

  await page.getByRole("button", { name: "I've verified my email" }).click();
  await expect(page.getByRole("heading", { name: "Purchases" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: purchaseName, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);

  await page.getByRole("button", { name: `Edit ${purchaseName}` }).click();
  await page.getByLabel("Item name").fill("E2E Shared Apples Updated");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: "E2E Shared Apples Updated" })).toBeVisible();

  await page.getByRole("button", { name: "Mark E2E Shared Apples as purchased" }).click();
  await expect(page.getByRole("heading", { name: "Complete planned item" })).toBeVisible();
  await page.getByRole("button", { name: "Mark as purchased" }).click();
  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(purchaseName);
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: purchaseName, exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Delete E2E Shared Apples Updated" }).click();
  await page.getByRole("button", { name: "Delete purchase" }).click();
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: "E2E Shared Apples Updated" })).toHaveCount(0);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: purchaseName, exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(purchaseName);
});
