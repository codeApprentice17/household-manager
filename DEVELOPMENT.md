# Development guide

How features in this app have been designed, built, checked and released. It is for people and coding
agents alike. [CLAUDE.md](CLAUDE.md) holds the branch and release rules; this explains how to do the work
well inside them. [README.md](README.md) covers running the app and its layout, and [SETUP.md](SETUP.md)
covers Firebase and deployment.

## 1. Understand the request

### Product context and usability baseline

Before giving an initial analysis, recommending a feature, or choosing development work, read [docs/future-ideas.md](docs/future-ideas.md) and [docs/usability-analysis.md](docs/usability-analysis.md) when they are present. These documents contain the product idea inventory, current usability findings, and proposed priorities.

- Consider relevant findings and candidates during the initial analysis. Explain whether the request addresses an existing finding, changes its priority, depends on resolving it, or is unrelated. Call out conflicts or likely usability regressions.
- Verify relevant findings against the current branch's code and actual interface. The assessment is a dated baseline, not a permanent truth; implementation changes may have made a finding stale or changed its severity.
- Treat proposed priorities and recommendations as planning input, not owner-approved requirements. Do not implement assessment recommendations unless the owner has selected that work.
- Keep AI source/code assessment distinct from real-user feedback. Never describe an inferred concern as an observed user problem or claim real-user testing that did not occur.
- If either document is absent from the current branch, say so rather than assuming its contents.

- Read the code the request touches before answering or changing anything. Say what the app does today
  ("the pantry name box has no autocomplete yet") before saying what you will add.
- A small, clear request: build it.
- A feature with real choices (a new page, new saved data, renaming a tab): propose it first and wait.
  Give the design briefly, then the choices you made that the owner might change, then the limits.
  Cash flow and meal planning were both agreed this way.
- When asked for ideas, rank them by use to the person, check that each gap really exists, and say which
  you would do first. Drop what the owner turns down.
- Stay within what was asked. Offer extras in a sentence instead of building them.

## 2. Build it

- Work on a `feature/...` branch off an up-to-date `develop`. One feature to a branch.
- Plain HTML, CSS and JavaScript modules. No build step, no framework, and no new dependency without asking.
- Put code where its kind already lives: rules and calculations in `src/data/`, page behaviour in
  `src/pages/`, shared controls in `src/ui/`, sign-in and sync in `src/cloud/`, and what each feature is
  in `src/extensions/`.
- Reuse before writing: `ui/dom.js`, `ui/autocomplete.js`, `ui/barcode.js`, `data/format.js`,
  `data/storage.js`. Storage keys go in `data/keys.js`, and renaming one loses saved data.
- Calculations take today's date and the lists as arguments, so they can be tested without a page.
- Calendar days, such as an expiry or pay date, are `YYYY-MM-DD` strings; moments are ISO timestamps.
  Money is added up in cents.
- Match the surrounding style. Comments say why, in plain words.
- Messages to the user say what happened and what to do. Nothing relies on color alone.
- Anything the app does by itself that a person would not assume says so in a toast (`ui/toast.js`). This means things
  that happen without being asked for, or that go further than what was asked, not the result of a button that says
  what it does. Offer Undo only where it can really be reversed: if the next sync would redo it, or it would take
  data back out of an account, say so and leave Undo off.
- Think about a phone first. Most use is on one.

### Foods

- Nutrition is held per 100 g or ml, or as a `portion` for something with no known weight, such as "1 sandwich".
- Never guess a conversion. What cannot be worked out is reported, with what would fix it, and a partial total says
  how much it covers. `units.js` and `foods.js` return `null` rather than an estimate.
- A log entry holds its own copy of the numbers, so that changing a food never rewrites a day already logged.
- New food information entered anywhere reaches `foods`, with a toast and Undo when it was not asked for directly.
- `foods` is the only place nutrition is read from. Pantry records do not hold it. A recipe's own typed nutrition
  stays on the recipe, since it describes the dish and not a food.

### Checklists

A new page:
- Copy the `<head>` of an existing page. Add the `<nav class="tab-bar">`, and if it shares a tab, the
  `<nav class="section-nav">`. `ui/nav.js` fills both.
- Add it to `PAGE_OWNER` in `extensions/registry.js` and to `layout` there, or nobody can reach it.
- Add it to `PAGES` in `tests/helpers.js` and `tests/pwa.test.js`, and to `tests/navigation.test.js`.

A new feature:
- An entry in `EXTENSIONS` in `extensions/registry.js`: `requires` must be on for it to work and is turned on
  with it, and `suggests` is only offered. New features are off for existing accounts, which keep what they use.
- Its pages, as above. The registry is the only way to add a page to the toolbar.
- If people should be able to start with it, a choice in `GOALS` in `extensions/goals.js`.
- Parts of other pages that belong to it check `currentExtensions()`, or carry `data-extension`. Turning a feature
  off hides it and never deletes anything. What a person does is saved whether or not the feature showing it is
  on, so that turning it on later shows everything already there.

Any new file:
- Add it to `FILES` in `sw.js` (a test fails otherwise). `CACHE` follows the version; `npm run changelog` sets it.
- A new stylesheet in `styles/` is imported in `styles.css`, before `navigation.css` and `responsive.css`.

A change a person will notice:
- Record it in the change's branch. The script picks the version from what `main` has (a feature raises the middle
  number, `--kind fix` the last) and keeps `package.json` and `CACHE` in step:

  ```bash
  npm run changelog -- --kind feature --page pantry "You can now sort the pantry."
  ```

- `--page` is the page's file name without `.html`. Each page shows only its own notes, once, so leave it out only
  for news about the whole app.
- Write one short, plain sentence about what the person can now do. Internal changes get no note. The owner
  approves the notes with the release.

A new synced list:
- A key in `data/keys.js`, and decide whose it is. Shared with a household: an entry in `LISTS` in `cloud/sync.js`
  and the collection name in `firestore.rules`, which deploys only from `main`. One person's own, even in a
  household: an entry in `PERSONAL_LISTS`, and it stays out of the rules' list. A test checks both.
- Update what the app says households share (`cloud/household.js` and `SETUP.md`).
- Entries need an `id`. Leave out empty fields.
- Older copies of the app and the live app share the database. Give new kinds of record a new list
  rather than adding them to one that older code would misread. Links between records go in `foodlinks` for the
  same reason: an older copy that edits a recipe or pantry item cannot lose what it never held. Repeating income is kept apart from
  recurring purchases for this reason: the old app would have charged a paycheck as an expense.

## 3. Check it

- Write a focused test first and watch it fail for the right reason, then the code that makes it pass: the rules
  in `src/data/` directly, and the page through `loadApp` in `tests/helpers.js`.
- `npm run test:e2e` runs the main journey in Google Chrome against the local Firebase emulators (it needs
  Java). Keep it to one or two journeys.
- `npm run lint` and `npm test` must both pass. For date logic, also run
  `TZ=Pacific/Auckland npm test`.
- Look at the page in a real browser at phone width (375px) and at desktop width. Check for sideways
  scrolling, clipped labels and boxes too small for their contents. Tests do not catch these.
- Put any test data back the way it was afterwards.
- For a refactor, compare the pages' appearance before and after, not only the tests.
- When something fails, find the cause before changing things, and test the explanation. A sign-in that
  "rejected the password" turned out to be the API key refusing the test link's address.

## 4. Hand it over

- After it reaches `develop`, the owner tries it at the test link. It uses the live data, so say so.
- Say what changed, how to try it, what you checked and **what you could not check** (camera scanning,
  real emails, syncing between devices, offline use). Never report something as working that was not run.
- Commit with messages that say what each change does, push, and give the pull request link and a short
  description.

## 5. Release

1. Pull request into `develop`. The workflow squash-merges it once `Tests` passes, then publishes the test link.
2. Fast-forward local `develop`, confirm it has everything from the branch, then delete the branch here and
   on origin.
3. Check the workflow run succeeded and the test link serves the change, then ask the owner to try it.
4. Only after the owner approves: pull request from `develop` into `main`. The workflow merges it once `Tests`
   passes and deploys it. Check first what it will carry, especially changes to `firestore.rules`.
5. Check the live run succeeded and that the live files match `main`.

A pull request that changes `.github/workflows/` is not merged by the workflow. The owner merges it by hand and
runs CI on that branch from the Actions page.

## Things that catch people out

- The app is called Household Manager, but its storage keys, service worker cache and Firebase-side names still start
  with `shopping-list`. They are invisible to people, and renaming a storage key loses saved data, so they stay.

- The test link and `localhost` use the **live** accounts and database.
- Database rules deploy only from `main`. Until then, household members cannot use a new list on the
  test link.
- The Firebase API key accepts only listed web addresses, set in Google Cloud. A new address (another
  test link, a new domain) has to be added there, or sign-in fails. That is the owner's setting to change.
- The app keeps a copy for offline use. After a release, reload once or twice.
- Some embedded browsers cannot register a service worker, so test offline use in a normal one.
