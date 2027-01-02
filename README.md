# Household Manager

A household app that runs in the browser and can be installed on a phone. Each person chooses which features they use, and what they turn off is only hidden:

| Feature | What it does |
|---|---|
| Shopping list | The list, scanning barcodes, and ticking things off into the purchase history |
| Pantry | What is at home, how much, and when it expires |
| Recipes | Recipes built from foods, sharing by link, and adding what is missing to the list |
| Meal plan | A weekly plan, and what the whole week needs |
| Nutrition | A daily log against targets, your foods, and nutrition worked out for recipes and the meal plan |
| Budget | Purchase history, recurring purchases and income, cash flow, spending charts and budgets |

A **food** (name, barcode, nutrition, serving and package size) is what the pantry, recipes and Nutrition share, so something entered once is known everywhere.

The app is plain HTML, CSS and JavaScript modules, with no build step. Each device works from its own copy in `localStorage`, which Firebase syncs between devices and household members after sign-in (see [SETUP.md](SETUP.md)). Product details for scanned barcodes come from [Open Food Facts](https://world.openfoodfacts.org).

## Run locally

From the repository root, start a local static server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser and sign in. This uses the live accounts and database. To run without sign-in and keep everything on this device, set `firebaseConfig` in `src/cloud/firebase-config.js` to `null`, and don't commit that change.

## Layout

| Path | What is there |
|------|---------------|
| `*.html` | One file for each page |
| `src/pages/` | The script behind each page |
| `src/data/` | Rules for the lists, foods, recipes, budgets and so on, plus storage keys and formatting. Most of it needs no page to test |
| `src/extensions/` | The features: what each one is and needs, which are on, and the first-run question |
| `src/cloud/` | Sign-in, households and sync |
| `src/ui/` | Parts shared between pages, such as the toolbar, autocomplete and barcode scanner |
| `styles/` | The stylesheet by part of the app, loaded through `styles.css` |
| `sw.js` | Offline support |
| `tests/` | Automated tests |
| `docs/integration-plan.md` | How this became one app, with the decisions behind it |

A new file under `src/` or `styles/` also goes in the list in `sw.js`, and the cache name there is bumped when what it saves changes. A test fails if a file is missing from the list.

## Tests

Requires Node.js 24. Run:

```sh
npm ci
npm run lint
npm test
```

Tests use Node's built-in test runner, with jsdom standing in for the browser. ESLint checks the code (`eslint.config.js`). GitHub Actions runs both on every pull request, with a user journey in a real browser (`npm run test:e2e`), and merges the pull request when they pass (see `.github/workflows/ci.yml`). Merges to `develop` are then deployed to a temporary test link, and approved merges to `main` to the live app; the one-time setup is in [SETUP.md](SETUP.md).

Before changing the code, read [DEVELOPMENT.md](DEVELOPMENT.md).
