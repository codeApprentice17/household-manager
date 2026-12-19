# Development workflow

For all development work:

1. Create a feature branch off `develop` and do the work there until it is done.
2. Let the user see the changes running on their machine, then wait for their approval.
3. Only after approval, merge into `develop`, push `develop` to origin, and delete the feature branch (including its copy on origin, if it was pushed).

`main` is not part of this flow. Change it only when the user asks.
