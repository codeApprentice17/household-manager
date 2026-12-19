Before changing anything, read [DEVELOPMENT.md](DEVELOPMENT.md): how to design, build, check and release work here.

@DEVELOPMENT.md

# Development workflow

For all development work:

1. Create a feature branch off `develop` and do the work there until it is done.
2. Let the user see the changes running on their machine, then wait for their approval.
3. Only after approval, commit and push the feature branch.
4. Open a pull request into `develop`, or give the user the link to open it. Merge only once the `Tests` check passes. The merge publishes a temporary test link.
5. After it is merged, update the local `develop` and delete the feature branch, including its copy on origin.

`main` is the live app. Change it only when the user asks, through a pull request from `develop`. Merging it deploys to production.

GitHub Actions does the deploying (`.github/workflows/ci.yml`), so don't run `firebase deploy` by hand unless the user asks. The test link uses the live accounts and database.
