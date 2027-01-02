# Login, cloud storage and hosting

One-time setup with a free Firebase project.

## In the Firebase console (https://console.firebase.google.com)

1. **Create a project.** Google Analytics is not needed.
2. **Add a web app** (the `</>` button). Copy the `firebaseConfig` object it shows into `src/cloud/firebase-config.js`.
3. **Authentication > Sign-in method:** enable **Email/Password**.
4. **Authentication > Settings > User actions:** turn on **Enable create (sign-up)** so accounts can be created in the app.
   Anyone with the app's address can then make one. Each account only reaches its own data, and only after
   verifying its email.
5. **Authentication > Settings > Authorized domains:** make sure `localhost` is listed.
6. **Firestore Database > Create database:** choose production mode.

## Publish (from this folder)

```bash
npx firebase-tools login
```

```bash
npx firebase-tools deploy
```

This uploads the security rules and the app. The app is then at `https://YOUR_PROJECT_ID.web.app`.

## Automatic deployment (GitHub Actions)

`.github/workflows/ci.yml` merges a pull request into `develop`, or from `develop` into `main`, once its tests pass, and then publishes what was merged:

| Branch    | What is deployed     | Where |
|-----------|----------------------|-------|
| `develop` | The site only        | A test link that expires 7 days after the last deploy, shown in the run's summary |
| `main`    | Site and rules       | The live app |

A pull request that changes the workflows is merged by hand, followed by **Actions > CI > Run workflow** on that branch.

The test link uses the same accounts and database as the live app, so changes made there are real.
Changed security rules take effect only once they reach `main`.

One-time setup, so GitHub can publish to the project:

1. In the [Google Cloud console](https://console.cloud.google.com/iam-admin/serviceaccounts), choose the
   Firebase project and create a service account, for example `github-deploy`.
2. Give it these roles: **Firebase Hosting Admin**, **Firebase Rules Admin**, **Service Usage Consumer**
   and **API Keys Viewer**.
3. Under its **Keys** tab, choose **Add key > Create new key > JSON**. A file downloads.
4. In the GitHub repository, open **Settings > Secrets and variables > Actions > New repository secret**.
   Name it `FIREBASE_SERVICE_ACCOUNT` and paste the whole file as the value.
5. Delete the downloaded file. It can publish to your project, so never commit or send it.

## Households

In the app, open the **Account** tab and, under Household, add someone by the email they sign in with.
They open **Account** and choose **Join**. No invitation email is sent, so tell them yourself. Members read and change the
inviter's shopping list, history, pantry, recipes, budgets, income, meal plan, recurring purchases and foods; their own stay as they were and return when they leave. What each person logs under Nutrition, their targets and their choice of features stay in their own space.

## On the iPhone

Open that address in Safari, tap Share > **Add to Home Screen**, open the app, then create an account or sign in.

## Existing data

The first sign-in on a device uploads what is already stored there. Data entered at `localhost` is only
visible at `localhost`, so sign in there once on your computer to bring it into your account.
