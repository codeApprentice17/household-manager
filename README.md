# Shopping List

A household shopping app that runs in the browser and can be installed on a phone. It keeps a shopping list, purchase history, income and cash flow, spending charts and budgets, recurring purchases and income, a pantry, recipes and a weekly meal plan, and it can scan product barcodes and share a recipe by link.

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
| `src/data/` | Rules for the lists, recipes, budgets and so on, plus storage keys and formatting. Most of it needs no page to test |
| `src/cloud/` | Sign-in, households and sync |
| `src/ui/` | Parts shared between pages, such as the toolbar, autocomplete and barcode scanner |
| `styles/` | The stylesheet by part of the app, loaded through `styles.css` |
| `sw.js` | Offline support |
| `tests/` | Automated tests |

A new file under `src/` or `styles/` also goes in the list in `sw.js`, and the cache name there is bumped when what it saves changes. A test fails if a file is missing from the list.

## Tests

Requires Node.js 24. Run:

```sh
npm ci
npm run lint
npm test
```

Tests use Node's built-in test runner, with jsdom standing in for the browser. ESLint checks the code (`eslint.config.js`). GitHub Actions runs both on every pull request and on pushes to `develop` and `main` (see `.github/workflows/ci.yml`). Merges to `develop` are then deployed to a temporary test link, and merges to `main` to the live app; the one-time setup is in [SETUP.md](SETUP.md).

Before changing the code, read [DEVELOPMENT.md](DEVELOPMENT.md).
