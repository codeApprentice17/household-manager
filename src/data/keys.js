// The localStorage keys. Renaming one would lose what people have saved under it.

// Lists that are synced between devices
export const STORAGE_KEY = "shopping-list-items";
export const HISTORY_KEY = "shopping-list-history";
export const RECURRING_KEY = "shopping-list-recurring";
export const PANTRY_KEY = "shopping-list-pantry";
export const RECIPES_KEY = "shopping-list-recipes";
export const BUDGETS_KEY = "shopping-list-budgets";
export const INCOME_KEY = "shopping-list-income";
export const MEALPLAN_KEY = "shopping-list-mealplan";
export const FOODS_KEY = "shopping-list-foods";
// Which food a pantry item or recipe ingredient is. Kept apart from those lists so older copies of the app never misread them.
export const FOODLINKS_KEY = "shopping-list-foodlinks";

// Lists that belong to the signed-in person, even inside a household: they always sync to the person's own space
export const SETTINGS_KEY = "shopping-list-settings";
// What a person ate, and their daily targets
export const FOODLOG_KEY = "shopping-list-foodlog";
export const TARGETS_KEY = "shopping-list-targets";
// Which pages' tutorials a person has done or turned down. Apart from the settings, which older copies of the app save whole.
export const TUTORIALS_KEY = "shopping-list-tutorials";

// Kept on this device only, for syncing
export const OUTBOX_KEY = "shopping-list-outbox";
export const OWNER_KEY = "shopping-list-owner";
// Whose personal lists this device holds. Apart from OWNER_KEY, which is whose household lists it holds.
export const PERSONAL_OWNER_KEY = "shopping-list-personal-owner";
// What has been read of "What's new"
export const NEWS_KEY = "shopping-list-news";
// Which account last used this device
export const ACCOUNT_KEY = "shopping-list-account";
// The display name of whoever is signed in
export const NAME_KEY = "shopping-list-name";
