# Shopping List

A minimal, browser-based shopping list. Items are stored in this browser using `localStorage`; no account, server-side storage, or external service is required.

## Run locally

From the repository root, start a local static server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## Tests

Requires Node.js 24. Run:

```sh
npm ci
npm run lint
npm test
```

Tests use Node's built-in test runner, with jsdom standing in for the browser. ESLint checks the code (`eslint.config.js`). GitHub Actions runs both on every pull request and on pushes to `develop` and `main` (see `.github/workflows/ci.yml`). Merges to `develop` are then deployed to a temporary test link, and merges to `main` to the live app; the one-time setup is in [SETUP.md](SETUP.md).
