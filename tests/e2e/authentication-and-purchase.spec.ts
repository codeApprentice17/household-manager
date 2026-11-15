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

  await expect(page.getByRole("heading", { name: purchaseName })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: purchaseName })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Shopping List" })).not.toContainText(purchaseName);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill(firstEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(
    page.getByRole("region", { name: "Purchase history" }).getByRole("heading", { name: purchaseName }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Purchase history" }).getByText("Price: 4.25", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Shopping List" })).toContainText(purchaseName);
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
