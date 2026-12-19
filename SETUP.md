# Login, cloud storage and hosting

One-time setup with a free Firebase project.

## In the Firebase console (https://console.firebase.google.com)

1. **Create a project.** Google Analytics is not needed.
2. **Add a web app** (the `</>` button). Copy the `firebaseConfig` object it shows into `src/firebase-config.js`.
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

## Households

In the app, tap **Account** at the top of a page and, under Household, invite someone by the email they sign in with.
They open **Account** and choose **Join**. No invitation email is sent. Members read and change the
inviter's shopping list, history, pantry, recipes, budgets and recurring purchases; their own stay as they were and return when they leave.

## On the iPhone

Open that address in Safari, tap Share > **Add to Home Screen**, open the app, then create an account or sign in.

## Existing data

The first sign-in on a device uploads what is already stored there. Data entered at `localhost` is only
visible at `localhost`, so sign in there once on your computer to bring it into your account.
