# Plan: one household app with a shared food model and extensions

## Status and handover (as of 23 December 2026)

**Read this first.** It says where the work stands and what to do next. The rest of this file is the design.

### Where things are

| Phase | State | Pull request |
|---|---|---|
| 0 groundwork | Released, so the rules are live | [#30](https://github.com/codeApprentice17/shopping-list/pull/30) |
| 1 extension registry and Settings | Merged into `develop` | [#28](https://github.com/codeApprentice17/shopping-list/pull/28) |
| 1b every feature optional, first-run question, switch-on summaries | Merged into `develop` | [#29](https://github.com/codeApprentice17/shopping-list/pull/29) |
| 2 foods: model, units, lists (2a), migration from the pantry (2b), pantry form with package size (2c) | Merged into `develop` | #30, #31, #32 |
| 3 recipes linked to foods: links, picker, computed nutrition (3a/3b) | Merged into `develop` | [#33](https://github.com/codeApprentice17/shopping-list/pull/33) |
| 3c sharing a recipe with food snapshots | Built | |
| 4 availability by amount, whole packages on the list | Merged into `develop` | [#34](https://github.com/codeApprentice17/shopping-list/pull/34) |
| 5 Nutrition extension: rules and lists (5a), Today and Targets (5b) | Released. The owner tried it, including scanning a barcode and a second device, and reports it works. | #36, #37 |
| 5c Foods screen, 5d logging from recipes, pantry and meal plan | Released | #38, #39 |
| Every food reaches the foods list; automatic actions say so; recipe nutrition while writing; name-first ingredients | Released | #40 to #43 |
| 6 move macro-tracker users | **Dropped.** Its only real user did not need their data kept, so macro-tracker was retired instead, see below | |
| 7 cleanup and docs | Built | |
| 8 rename to "Household Manager", old repo and project cleanup | Not started, user-driven, last | |

### Released

`main` and `develop` hold everything above (service worker cache `shopping-list-v47`). It went live through [#44](https://github.com/codeApprentice17/shopping-list/pull/44) on 23 December 2026, and the owner checked the live app afterwards. That release also made the `firestore.rules` change live, so household members can now sync foods and links.

A later release is still a pull request from `develop` into `main`, made only when the owner asks, with the diff read first.

### Macro-tracker is retired

The owner deleted its Firebase project (`macro-tracker-5be9a`) with its accounts and data, and archived its repository, which stays readable. Nothing in this app depends on either. Its Open Food Facts text search was never shipped. Later features made it unnecessary, and the owner chose not to keep it.

### What is built

- **Extensions:** `src/extensions/` (`registry.js`, `enabled.js`, `current.js`, `goals.js`, `summaries.js`), `src/ui/nav.js`, `src/ui/first-run.js`, and the Features panel in `src/pages/account-page.js`. Features today: `list`, `pantry`, `recipes`, `mealplan`, `budget`. The choice is saved in the personal `settings` list (`PERSONAL_LISTS` in `cloud/sync.js`), which always syncs to the signed-in person's own space even inside a household.
- **Foods:** `src/data/foods.js` (model, scaling), `units.js` (conversion through g/ml, returns `null` rather than guessing), `food-store.js` (pantry item to food, links), `food-migration.js` (seeds foods from the pantry after the first full sync, idempotent, never edits pantry records), `productToFood`/`lookUpFood` in `product-facts.js`. Lists `foods` and `foodlinks`.
- **Recipes:** `recipe-foods.js` (links `recipe-<id>-<n>`, `recipeNutrition` with coverage), `src/pages/recipes/food-picker.js` (food choice, one-tap suggestion that never links on its own, small food editor with unit weights).
- **Availability:** `availability.js` (needs per food, stock = pantry count x package size, verdicts have/partial/missing/unknown, whole packages), used by the recipe page, recipe list badges and the meal plan.
- Pantry records still hold what was typed (per-serving `nutrition`, `servingSize`); foods are written alongside. This is deliberate, so older app copies keep working. Phase 7 removes the old fields only once everything reads foods.

### What to do next

1. **Old pantry nutrition fields stay for now.** Phase 7 meant to remove them once everything read foods, but not everything does: a pantry item's typed nutrition is still shown, is what the nutrition fallback uses, and older copies read it. Removing them would need its own migration and gains little.
2. **3c, sharing with food snapshots** is built. A link gains an optional `foods` list, which older copies ignore. Whoever keeps the recipe gets those foods, unless they already have one with that barcode or name: what they have is never changed. A link only carries foods that have nutrition, and drops them if they would make it too long to open. The shared page shows the nutrition they add up to.
3. **Phase 8** as written below, which is driven by the owner and comes last.

### Things that are easy to get wrong

- The work rules in `CLAUDE.md` and `DEVELOPMENT.md` apply to every change: feature branch off `develop`, let the user see it, **wait for approval before committing**, PR into `develop`, merge only once `Tests` passes and the user says so, then delete the branch and check the test link. A feature with real choices is proposed first and waits for approval.
- Never delete the Firebase project `household-manager-1c090`: it is this app's live project. Phase 8 is about the old `expense-tracker-7d9dd` project, and only the user deletes things.
- The test link and `localhost` use the **live** accounts and database. Do not sign in with the user's credentials. To check a page in a browser, serve a scratch copy with `firebaseConfig = null` (no sign-in), then delete it. This is how every UI change here was checked at 375px and desktop.
- Camera barcode scanning, real cloud sync (a brand-new account's first read, a second device), household members and offline use have **never been run by me**. Say so in hand-overs.
- Pantry items from before Phase 2c have no package size until edited or scanned, so many ingredients show "Cannot tell" at first. That is expected, and it is reported, never guessed.
- `sed -i` on this machine needs an empty backup argument; use a small Python script for multi-line edits.
- Every new file goes in `FILES` in `sw.js` and `CACHE` is bumped when saved files change (a test enforces the first).
- A known harmless test noise: a `TypeError ... cashflow-page render` line from a late `pageshow` after teardown. It existed before this work and no test fails.

### Phase 5 decisions (agreed 23 December 2026)

- **Foods with no known weight**, such as "1 sandwich", keep what one serving holds in an optional `portion` field (`{ label, nutrients }`) on the food. A new basis unit was rejected: `toBasis` would read "serving" as ml and give wrong amounts. To recipes and availability such a food simply has no nutrition. This adds to decision 6 below.
- **Today shows five nutrients** with targets. Sugar, saturated fat and sodium are saved in each log entry but not shown yet.
- **Recipe nutrition (5d):** computed values hide when Nutrition is off. Nutrition a person typed in stays visible.
- **Foods stay one shared list.** A food someone logs appears in the household's foods, but not when or whether they ate it.
- The registry entry moved from 5a to 5b, so that no merged slice offers a switch with nothing behind it.
- **Foods has its own page, under the Nutrition tab** (5c). That answers the first open question below for people using Nutrition; nobody else has a way to browse foods yet. There is no delete: merging covers duplicates, and a food may be linked from recipes and the pantry.
- **Logging (5d):** a recipe logs its complete computed total first, then what was typed in, then a partial total with its coverage saved on the entry. Logging never changes the pantry. Only today's planned meals can be logged, because the log only shows today.

### Every food reaches the foods list (agreed 23 December 2026)

The owner asked for a recipe's item name and food to be one box with suggestions, and for new food information entered anywhere to reach the foods list. This replaces "a suggestion never links on its own":

- **Recipes:** an ingredient starts as its name box alone, and what goes in it must be chosen from the list. The last option is `Create "what was typed"`, so nobody is stuck, and it is left out only when the name is exactly a food already listed. Saving waits until every named ingredient is chosen. Choosing brings up the quantity and unit, filled in with one serving (`defaultServing`): the serving size, `1 whole` for a portion with no weight, the 100 g or ml its numbers are for when it has no serving size, and empty for a new food. A new food is only made when the recipe is saved, without notes such as ", minced". Saved recipes and pasted lists show their amounts straight away. Keeping a shared recipe makes its foods the same way.
- **Pantry:** nutrition typed with a serving of no known weight becomes the food's `portion`. Foods already linked get it on the next sync, once, and only if they have no numbers of their own.
- **Shopping list:** a scanned product with nutrition becomes a food once the item is added.
- **Not added:** a name typed alone on the shopping list or in the pantry, because those lists also hold things that are not food. Such a name is still suggested on recipes. A recipe's own typed nutrition stays on the recipe.
- **Every automatic add shows a toast with Undo** for six seconds, staying while the pointer or keyboard is on it. Undo removes the food and its links. The recipe, pantry item or log entry stays. A pantry item keeps a `declined` link so that the sync does not make the food again. A recipe's ingredients become foods again if that recipe is saved again.
- **Availability:** a food that is only a name has nothing to measure with, and an ingredient with no amount has nothing to compare, so both keep being judged by name.

### Automatic actions say so (agreed 23 December 2026)

The rule is in `DEVELOPMENT.md`. As built, **with Undo:** foods added automatically, a shared food changed by logging or a pantry edit, and a ticked-off item, where one Undo covers everything ticked while the message shows. **Without Undo:** recurring charges and income, since the plan has moved on past them; this device's data going up at first sign-in; pantry nutrition filled into older foods; and being removed from a household.

### Recipe nutrition while writing (agreed 23 December 2026)

The recipe form shows what its ingredients come to as they are typed, when Nutrition is on. Counted in "whole", one is the food's portion or its serving unless someone has said what one whole weighs, and the recipe says so each time ("Egg: 1 whole counted as 50 g"), so this is stated, not silently guessed. An ingredient's unit follows its food by default. A different unit can be chosen, and when that needs a value the food does not have, the row names the value, gives a box for it, and offers the food's own unit instead. A weight is never assumed. This changes "to recipes such a food has no nutrition" in the Phase 5 decisions: a portion can now be counted, though not measured in grams.

### How work reaches GitHub (agreed 23 December 2026)

The environment these sessions run in cannot reach GitHub, and the owner does not want that changed. So:

- **One approval:** the owner's "approved" on a batch also means "merge into `develop` once `Tests` passes". Releases to `main` still need their own go-ahead.
- The owner reviews from screenshots and what is reported, then tries the real thing on the test link after merging.
- After approval, commit locally and make a git bundle. The owner runs their publish script on their Mac, which pushes each branch, opens its pull request, waits for `Tests` and merges with a merge commit.
- Several slices may go in one bundle, each building on the last. This relies on merge commits, so never squash them.
- CI results, the test link and deploys cannot be seen from here. Ask the owner, and say so in hand-overs.
- Walk the owner through exactly what to do and what command to run at each step.

## Goal

Merge macro-tracker into shopping-list as one app. A **food item** (name, barcode, nutrition, package size) is the
shared object. Recipes are built from foods, so their nutrition is computed. Pantry and shopping list work in the
same foods, so a recipe or a week of meals can say what is missing and add it to the list.

The **core** is internal: sign-in, accounts and households, sync, settings and the food model. It is not something a
person sees or chooses. Everything a person uses is a **feature** (an extension in the code), and each person decides
which features appear in their app. A first-run question ("What do you want to use this for?") picks a sensible
starting set, and the Features panel on the Account page changes it at any time.

## Core and features

**Core (internal, never switched off):** sign-in and accounts, households, sync, the settings list, the food model
(from Phase 2), and the Account page with its Features panel. It has no tab of its own except Account.

**Features** (each is an extension in `src/extensions/registry.js`):

| Feature | Contents | Needs | Suggests |
|---|---|---|---|
| **Shopping list** | The list, scanning barcodes, completing items into the purchase history | | |
| **Pantry** | What is at home, expiry dates | | Shopping list |
| **Recipes** | Recipes with linked ingredients, share by link, "add missing to list" | | Shopping list, Pantry |
| **Meal plan** | Weekly plan, needs for the whole week | Recipes | |
| **Nutrition** | Daily log, targets, computed nutrition on recipes and meal plan (from macro-tracker) | | |
| **Budget** | Purchase history, recurring purchases and income, cash flow, income, spending, budgets | | Shopping list |

"Needs" is a hard dependency: switching the feature on switches that one on too. "Suggests" is only offered: the
first-run bundles include it, and the Features panel mentions it, but nothing is forced. The pantry reads what was
bought from the saved purchase history, so it keeps working when the Purchases page (part of Budget) is hidden.

Rules for users:

1. Turning a feature off hides it. It never deletes its data. Turning it on again restores everything.
2. Turning one on also turns on what it needs, and says so.
3. Parts of other screens appear only when their feature is on (for example recipe nutrition needs Nutrition).
4. Existing accounts keep what they use today. A new account is asked what it wants, and can skip.

## What the code looks like today (relevant facts)

- Pages are separate HTML files. `src/ui/nav.js` has hard-coded `TABS` and `SECTIONS`. `tests/navigation.test.js` asserts them.
- Synced lists are the 8 entries of `LISTS` in `src/cloud/sync.js`, each a key in `src/data/keys.js`, saved to `localStorage` and pushed through an outbox.
- `firestore.rules` names the shareable lists explicitly. **A new list is denied until the rules list it.** (The template apps allow any list name; this app does not.)
- CI deploys `develop` to a temporary test link with **hosting only**. Rules deploy from `main` alone, and the test link shares the live database.
- `sw.js` lists every file, and a test fails when a file is missing. The cache name is bumped when files change.
- Pantry items are keyed by lowercase name (`item-<name>`). Quantity is a count of purchased items, not an amount.
- Household members read and write the **owner's** lists. Their own lists are separate.
- Recipe ingredients are `{quantity, unit, name}` with free-text names. Nutrition is typed per serving.
- Shopping-list already has a richer Open Food Facts lookup (`product-facts.js`, 8 nutrients). Macro-tracker has its own (5 nutrients).

## Design decisions

### Food item

```
food {
  id            barcode if known, else a uuid
  name, brand, barcode
  basis         { amount: 100, unit: "g" | "ml" }   what the nutrients are per
  nutrients     { calories, protein, carbs, fat, fiber, sugar, saturatedFat, sodium }   optional each
  serving       { amount, unit, label }             e.g. 40 g, "1 bar"
  package       { amount, unit }                    one purchased unit, e.g. 500 g
  conversions   { cup: 125, whole: 50, ... }        grams (or ml) per unit, optional
  source        "open-food-facts" | "manual" | "migrated"
}
```

- Stored in a new synced list `foods`, shared with the household like the other food lists.
- The union of both apps' nutrients is kept. Macro-tracker's five are a subset.
- Pantry items and recipe ingredients are linked to foods through the separate `foodlinks` list (see "Compatibility with older copies"). Name matching stays as the fallback, so nothing breaks if a link is missing.

### Units and availability

- Convert through grams or ml: mass and volume tables from `recipes.js` `UNITS`, plus per-food `conversions` for cups and counted items.
- **Never guess silently.** If a conversion is missing, the result is marked "estimate unavailable" for that ingredient, and the app asks for the number once and saves it on the food.
- Pantry holds a count of packages. On-hand amount = count x `package`. Without a package size the app can say "have some" but cannot compare quantities, and it asks for the size.
- Missing amount becomes packages with `ceil(missing / package)`, which fits the list's whole-number quantity rule.

### Personal versus shared data

Household members use the owner's lists. Nutrition intake is personal, so `foodlog`, `targets` and `settings` must stay in the signed-in person's **own** space and not be added to the household list in the rules. `foods`, `recipes` and `pantry` are shared.

**Found while checking the code:** `cloud.js` picks one "space" per device (`useSpace`), either the person's own or the household owner's, and `sync.js` sends every list in `LISTS` there. So today a household member's device has no way to keep a list in their own space. Personal lists need a small change to sync: a second list table (`PERSONAL_LISTS`) that always uses the signed-in person's own uid. This is the riskiest piece of Phase 1 and gets its own tests (member joins, member leaves, device switches accounts) before anything depends on it.

### Compatibility with older copies of the app

`DEVELOPMENT.md` says the live app and older copies share the database, and a new kind of record gets a new list so old code cannot misread it. Adding `foodId` to existing pantry records and recipe ingredients would break that: an old copy editing a recipe would silently drop the link. So the links live in a new list, `foodlinks`, keyed by what they link (`pantry-<id>`, or `recipe-<id>-<ingredient number>`), and the pantry and recipe records keep their current shape. Name matching stays the fallback, so a lost link costs convenience, not data.

### Extension registry

A plain module, `src/extensions/registry.js`, with no page code. As built in Phase 1 it holds `{ id, title, about, requires }` and a `layout(enabled)` function for the toolbar. Phase 1b adds `suggests`.

- `resolveEnabled(settings, data)` returns the enabled set with requirements added.
- `nav.js` builds tabs and section nav from the registry and the enabled set.
- A page for a disabled extension, opened by a bookmark, shows "This is turned off" with a link to Settings. It never breaks.
- Settings live in one document in a new own-only list `settings`.
- No settings yet: infer from data (Budget if any income, budgets, recurring plans, or priced or non-grocery purchases exist; Recipes and Meal plan if those lists are non-empty). In Phase 1b this also covers Shopping list and Pantry, so an account that has used them keeps them. An account with no data and no saved choice is new, and is asked (Phase 1b).

### Splits in the current Finances tab

- **Purchases** (`history.html`) and **Recurring** (`recurring.html`, purchases and income together) stay in Budget, under Finances. The pantry reads the purchase history data directly, so it works without the page. Recurring charges still arrive in the history while Budget is off, since turning an extension off only hides it.
- **Item category, store and price** stay on the add-item form whether or not Budget is on, because they are how Budget gets its data later (see "Switching features on later"). If the form feels crowded they can sit under an optional "More details" fold, but they are never removed.

## Phases

Each phase ships on its own through the normal flow: feature branch, pull request, `develop`, then `main`. Each ends with lint and tests passing, and leaves the app working for today's users. Sizes are relative: S, M, L.

### Phase 0: groundwork (S)

1. Add `foods` and `foodlinks` to the household list in `firestore.rules`. `settings`, `foodlog` and `targets` need no entry, because the rule for a person's own data already covers them.
2. Update what the app says households share (`cloud/household.js` and `SETUP.md`).
3. Write down the baseline: run `npm ci`, lint and tests, and record the result.

Rules reach the live database only through a pull request from `develop` into `main`, which `CLAUDE.md` says happens only when you ask, and it must be checked for what it carries. So this is a request to you, not something I do on my own. Until it is merged, a household member cannot use the new lists on the test link.

Done when the rules are live and the test link still works.

### Phase 1: extension registry and Settings (M)

1. `src/extensions/registry.js` and `src/extensions/enabled.js`, with unit tests (dependencies, defaults, inference for existing accounts).
2. Personal lists in sync: add `PERSONAL_LISTS` to `sync.js` so `settings` (and later `foodlog` and `targets`) always go to the signed-in person's own space, with tests for household members.
3. Add `SETTINGS_KEY` to `keys.js` and a Settings section on `account.html` with one switch per extension and its one-line description.
3. Rewrite `nav.js` to use the registry. Update `navigation.test.js` to cover core-only, all-on and requirement cases.
4. Make Purchases and Recurring pages part of Budget (they stay under Finances).
5. Disabled-page notice. Update `sw.js` (new files, cache bump).

Done when: an existing account looks the same as today; a new account sees List, Pantry, Account; each toggle shows and hides pages; data survives a toggle off and on.

### Phase 1b: every feature optional, with a first-run question (M)

Builds on Phase 1 and comes before Phase 2, so that the food model is designed knowing List and Pantry are optional.

1. Registry: add `list` and `pantry` as features. Add `suggests` next to `requires`. Pages need a way to say which page they are (a `data-page` attribute), because `index.html` and `pantry.html` have no section bar to read it from.
2. Home: `index.html` is the app's entry point (`manifest.webmanifest` start URL). With Shopping list off it redirects to the first enabled tab, or to Account when nothing is on.
3. Inference: extend it to Shopping list (items or purchase history exist) and Pantry (pantry records or grocery purchases exist), so an account that already uses them keeps them.
4. First run: one screen, "What do you want to use this for?", with plain-language checkboxes. Each choice maps to features:
   - Plan shopping and keep track of what is at home: Shopping list, Pantry
   - Cook from recipes and plan meals: Recipes, Meal plan, with Shopping list and Pantry suggested
   - Track what I eat: Nutrition (added to the question when Nutrition exists, in Phase 5; until then the question has three choices)
   - Track spending and income: Budget

   The next step shows the result as switches to adjust before continuing. It can be skipped, and skipping gives Shopping list. Nobody needs the word "extension".
5. When to ask: only with no saved choice **and** after the first sync has finished with empty lists, so a returning person on a new device never sees it. `cloud.js` needs to report "first sync done" (the personal `settings` watch and the shared lists). Without a connection it does not ask.
6. Household members: a person who joins a household sees its data, so they count as an account with data and keep List and Pantry (and whatever the data suggests) without being asked. They can change it under Features. Only an account with no data anywhere is asked.
7. Switching on later (see "Switching features on later"): keep price, store and category on the add form; add a "no price" filter to Purchases; the switch-on summary for Budget and Pantry, with its pure `summaryFor` function.
8. Tests: each choice maps to the right set; skipping; a returning person is not asked; an existing account is not asked; the redirect; Account is always reachable; the switch-on summaries count correctly; the "no price" filter lists the right purchases. (The test that Budget shows earlier purchases when turned on later is already written.)

Done when: a new account is asked once and gets only what it picks; an existing account is never asked and looks the same; a person who picks only Nutrition has no List or Pantry tab and the app still opens; turning Budget on after a month of list use shows every purchase, says how many have no price, and gets from there to the ones that need one.

### Switching features on later (design rule, built in Phase 1b)

**Capture always, show on demand.** What a person does is saved whether or not the feature that presents it is on. Features read and derive; they do not decide what gets recorded. So turning a feature on later shows everything already there, with no import step. Phase 1 already works this way for Budget (a test covers it: purchases made with Budget off are on the Purchases page and in the cash flow totals once it is on).

Where a feature needs something a person would not enter without it, it needs one of two helps:

| Feature | What carries over | What cannot | Help |
|---|---|---|---|
| Budget | Every purchase, with store, category and any price entered. Recurring charges and income keep arriving while it is off. | Spending counts only purchases that have a price. Without one a purchase appears as "No price" and adds nothing to totals. | Keep price, store and category on the add form. Prefill the last price for the same item (already done). A one-time summary on switching on. |
| Pantry | Built from grocery purchases already in the history. | A month of purchases would all show as still at home. | On switching on, offer "start from today" or a quick pass to clear what has been used. |
| Recipes, Meal plan | Nothing to carry: they are what the person writes. | | None needed. |
| Nutrition | Nutrition facts of products already scanned (once foods exist, Phase 2). | What was eaten before it was on cannot be recovered. | None. It starts when it is turned on. |

**The switch-on summary** is one short message shown when a feature is turned on from the Features panel, and it needs no action to dismiss. For Budget: "You have 142 purchases since March. 37 have prices. Add the missing prices?", linking to the Purchases entries that have none (filter for no price, entries are already editable). For Pantry: the start-from-today choice above. The counts come from a pure function per feature (`summaryFor(feature, data)`), tested on its own.

### Phase 2: foods (L)

1. `src/data/foods.js` (schema, validation, scaling to serving and to basis) and `src/data/units.js` (conversion, with the "unavailable" result). Pure modules with tests that need no page.
2. Merge the Open Food Facts lookups: `product-facts.js` gains a `productToFood` function producing a `food`. The macro-tracker version is ported as test cases.
3. `foods` list in `keys.js` and `sync.js`. A one-time, idempotent migration seeds foods from pantry `nutrition`, `servingSize`, `barcode` and `brand`, and sets `foodId`. It is tested on fixtures and never deletes the old fields.
4. Pantry and the add-item form pick or create a food. Scanning a barcode finds or creates it. Package size is asked for in the food editor.

Done when: scanning creates a food with nutrition; pantry shows it; old pantry data is intact; migration is safe to run twice.

### Phase 3: recipes linked to foods (L)

1. Ingredients keep their shape, `{quantity, unit, name}`. Each ingredient's food is recorded in `foodlinks`, so unlinked ingredients and plain-text ones still load.
2. Recipe form: after pasting, suggest a food for each ingredient (by name), with a one-tap confirm and a "create food" option. `autocomplete.js` already exists.
3. `recipeNutrition(recipe, foods)` returns per-serving values plus **coverage** ("6 of 8 ingredients"), so an incomplete total is labelled, never presented as complete. Typed nutrition remains the fallback for unlinked recipes.
4. Sharing keeps the current link format and adds optional food snapshots, so the receiver gets foods created, not dangling ids.

Done when: a recipe with all ingredients linked shows computed nutrition (when Nutrition is on) and marks partial ones.

### Phase 4: availability and shopping (M)

1. `needsFor(recipes, scale)` sums required amount per food. `shortfall(needs, pantry, foods)` compares with on-hand.
2. Recipe page: "What do I have?" with have, partial and missing per ingredient. "Add missing to list" creates list items in whole packages.
3. Meal plan: the same for the whole week.
4. Optional later step: "I cooked this" subtracts from the pantry.

Done when: planning a week and tapping once produces the right list with sensible quantities, and ingredients without conversions are reported separately.

### Phase 5: Nutrition extension (L)

1. Port macro-tracker's pure rules into `src/data/nutrition.js` with their tests: nutrients, targets and daily totals (tenths-rounding included).
2. New `nutrition.html` and `src/pages/nutrition-page.js`: today's log, targets, add by food, by recipe serving, or from the pantry. The log entry stores a **snapshot** of the nutrition eaten, so later edits to a food do not rewrite history.
3. Lists `foodlog` and `targets` (own-only). Meal plan gets "log this meal".
4. Nutrition totals appear on recipes and the meal plan when this extension is on.

Done when: everything macro-tracker does today works inside shopping-list, for one person within a household.

### Phase 6: move macro-tracker users (dropped)

Not built. Macro-tracker's only real user did not need their data kept, so there was nothing to move, and no import was written. See "Macro-tracker is retired" above.

### Phase 7: cleanup (S)

1. Update `README.md`, `DEVELOPMENT.md` and `CLAUDE.md` for the registry (how to add an extension, where its lists, rules and service worker entries go). Done, and a test now checks that every feature's pages and every list's rule entry exist.
2. Remove dead code. Done. The old pantry nutrition fields stay, see "What to do next".

### Phase 8: rename to "Household Manager" (S, after the extensions land)

The Firebase project is already `household-manager-1c090`, so the app's name would finally match it. A rename touches several places, and one of them is yours alone, so it is done last, as its own change, with the exact name picked then:

0. **Free the name and the address first.**
   - The name `household-manager` is taken on GitHub by the old repository (a separate Vite/TypeScript app). Archive it, then rename it (for example `household-manager-v1`) before renaming this repo. An archived repo still holds its name.
   - The old app's Firebase project is `expense-tracker-7d9dd`, with hosting site `householdmanager`. It is **not** this app's project: this app uses `household-manager-1c090`, whose name looks similar. Only the first may be deleted. Deleting `household-manager-1c090` would erase this app's accounts and data.
   - The new address is a new hosting **site** inside `household-manager-1c090` (Firebase console, Hosting, "Add another site"), not a new project. `household-manager.web.app` looks unclaimed (it answers "Site Not Found"), and creating the site is the real test. `householdmanager` is only free after the old site or project is gone.
   - `firebase.json` needs `"site": "<new id>"`, and `ci.yml` deploys (including the test link) must use it.
   - The new address is a different origin: installed copies and bookmarks at `household-manager-1c090.web.app` keep their own saved data and service worker and are not moved automatically. The old default site cannot be deleted, so keep it serving, or redirect it, until everyone has signed in at the new address. Unsynced changes on an old copy stay there.
   - Add the new address to the Firebase API key's allowed referrers (Google Cloud) and check it is listed under Authentication, Settings, Authorized domains, before switching.
1. GitHub repository name (GitHub redirects the old address, but update the local remote and any links).
2. App name in `index.html` titles, the manifest (`name`, `short_name`) and the `apple-mobile-web-app-title` meta tags on every page.
3. `CACHE` name in `sw.js` (`shopping-list-v..`). Changing it makes the old cache get dropped once, which is safe.
4. localStorage keys all start with `shopping-list-`. **Do not rename these.** `DEVELOPMENT.md` says renaming one loses saved data, and the name is invisible to users.
5. Docs: `README.md`, `SETUP.md`, `DEVELOPMENT.md`, `CLAUDE.md`.
6. If the hosting address changes, the Firebase API key's allowed web addresses (Google Cloud) must list the new one first, or sign-in fails. That setting is yours to change. Installed home-screen copies keep the old name until reinstalled.

## How each phase is worked (from `CLAUDE.md` and `DEVELOPMENT.md`)

- One `feature/...` branch off an up-to-date `develop` per phase (Phase 2 and 3 may each split further). Nothing is committed until you have tried it locally (`python3 -m http.server 8000`, which uses live data) and approved it. Then a pull request into `develop`, merged once `Tests` passes, and the branch deleted.
- Each new page is added to `PAGES` in `tests/helpers.js` and `tests/pwa.test.js`, and to `tests/navigation.test.js`. Each new file goes in `FILES` in `sw.js`, with a `CACHE` bump. New stylesheets are imported in `styles.css` before `navigation.css` and `responsive.css`.
- A phase also gets `TZ=Pacific/Auckland npm test` where dates are involved (the Nutrition day totals), and a look at phone width (375px) and desktop in a real browser. Camera scanning, syncing between devices and offline use cannot be checked by tests, and the handover for each phase says so.

## Testing approach

- New logic goes in pure modules with tests: registry, foods, units, recipe nutrition, shortfall, nutrition totals, import.
- Update `navigation.test.js` and `pwa.test.js`. Add a test that every extension's pages, lists and rule entries exist.
- Use the temporary test link to try each phase against real accounts before merging to `main`.
- No rules emulator tests exist in this repo. Consider adding them in Phase 0 for the new lists, since the rules deploy to the live database. That would add a dev dependency, which `DEVELOPMENT.md` says needs your approval.

## Risks

| Risk | How it is handled |
|---|---|
| Live data and the sync outbox | Additive changes only. New fields are optional. The migration is idempotent and deletes nothing. |
| Rules deploy only from `main`, and the test link uses the live database | Phase 0 ships the rules first. Code that writes a new list goes out after. |
| Wrong nutrition from bad unit conversion | Missing conversions are reported, not guessed. Partial recipes show their coverage. |
| Household members sharing personal nutrition data | `foodlog`, `targets` and `settings` are kept in each person's own space through `PERSONAL_LISTS`, and left out of the household list in the rules. The sync change gets its own tests first. |
| An older copy of the app dropping new links | Links live in their own list, `foodlinks`, so old code never edits them. |
| The app growing again | The registry is the only way to add a page. Each extension is off for new accounts. |
| Open Food Facts gaps and errors | Keep the existing "check against the label" note. Everything is editable. |

## Decisions I have assumed (change any of these)

1. Shopping-list is the host. Macro-tracker is retired.
2. Purchases and Recurring are part of Budget. The pantry keeps working from the saved purchase history without them.
3. The core is internal (accounts, households, sync, settings, foods). Every feature a person sees is optional, including Shopping list and Pantry. Existing accounts keep every feature they have data for. New accounts are asked once what they want, and skipping gives Shopping list.
4. Nutrition intake is personal even inside a household.
5. Strength-training is out of scope. It could become an extension later, but it needs its own sharing model.
6. Foods are stored per 100 g or ml, and the nutrients are the union of both apps' lists.

## Open questions

Still undecided (the user has not answered them):

- Should "Foods" have its own page for browsing and editing, or only appear inside the pantry and recipe screens?
- Is a "cooked this" step that subtracts from the pantry wanted, or is that more bookkeeping than you want?
- Beyond the first-run question, should the app ever suggest a feature later (for example, a hint after the first recipe), or is the Features panel the only place?
