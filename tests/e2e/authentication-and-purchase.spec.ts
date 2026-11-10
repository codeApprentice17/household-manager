import { expect, test } from "@playwright/test";

function createTestEmail(label: string): string {
  return `household-manager-${label}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
}

async function register(page: import("@playwright/test").Page, email: string) {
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
  await expect(page.getByText("Price: 4.25")).toBeVisible();
  await expect(page.getByText("Store: E2E Market")).toBeVisible();
  await expect(page.getByText(`Date: ${localDate}`)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await register(page, secondEmail);
  await expect(page.getByText("No purchases yet")).toBeVisible();
  await expect(page.getByRole("heading", { name: purchaseName })).toHaveCount(0);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  await page.getByLabel("Email").fill(firstEmail);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: purchaseName })).toBeVisible();
  await expect(page.getByText("Price: 4.25")).toBeVisible();
});
