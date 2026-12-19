# Shopping List

A minimal, browser-based shopping list. Items are stored in this browser using `localStorage`; no account, server-side storage, or external service is required.

## Run locally

From the repository root, start a local static server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## Tests

Requires Node.js 18 or newer. Run:

```sh
npm test
```

Tests use Node's built-in test runner and require no installed dependencies.
