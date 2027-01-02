Before changing anything, read [DEVELOPMENT.md](DEVELOPMENT.md): how to design, build, check and release work here.

@DEVELOPMENT.md

# Development workflow

For all development work:

1. When a change adds or alters a screen, prototype it first: copy `review/design-review.html` to another name in `review/`, fill in its REVIEW block with mockups and your questions, and have the user paste their notes back. Skip this for small fixes. Prototypes are throwaway: never commit one, and delete it once its feedback is in the app.
2. Create a feature branch off `develop` and do the work there until it is done.
3. Start each change with a test you have watched fail. Commit and push the branch as you go.
4. Open a pull request into `develop`. The workflow squash-merges it once `Tests` passes. Do not merge it yourself.
5. Ask the user to try the change at the test link.
6. Wait for their approval. For changes, use a new feature branch; to drop the feature, revert it through a pull request into `develop`. Have only one feature at a time waiting for approval, because a release takes everything on `develop`.
7. Delete the merged branch, here and on origin.

`main` is the live app. Only after the user's explicit approval, open a pull request from `develop` into `main`. The workflow merges it once `Tests` passes and deploys it. Do not merge it yourself.

When a change alters a lasting fact in [PROJECT-CONTEXT.md](PROJECT-CONTEXT.md), update it in the same commit.

GitHub Actions does the deploying (`.github/workflows/ci.yml`), so don't run `firebase deploy` by hand unless the user asks. The test link uses the live accounts and database.

## Working efficiently

- One session per feature: after a release, suggest starting the next one in a new session.
- Keep output short: read only the lines needed, and show the summary and failures of long commands.
- Stop at the first failure: do not run checks after an edit that failed.
- Give every long command a time limit.
- While CI or a deployment runs, wait in the background and say where things stand.
