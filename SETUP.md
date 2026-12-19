# Login, cloud storage and hosting

One-time setup with a free Firebase project.

## In the Firebase console (https://console.firebase.google.com)

1. **Create a project.** Google Analytics is not needed.
2. **Add a web app** (the `</>` button). Copy the `firebaseConfig` object it shows into `src/firebase-config.js`.
3. **Authentication > Sign-in method:** enable **Email/Password**.
4. **Authentication > Users > Add user:** create your own login.
5. **Authentication > Settings > User actions:** turn off **Enable create (sign-up)**, so nobody else can make an account.
6. **Authentication > Settings > Authorized domains:** make sure `localhost` is listed.
7. **Firestore Database > Create database:** choose production mode.

## Publish (from this folder)

```bash
npx firebase-tools login
```

```bash
npx firebase-tools deploy --project YOUR_PROJECT_ID
```

This uploads the security rules and the app. The app is then at `https://YOUR_PROJECT_ID.web.app`.

## On the iPhone

Open that address in Safari, tap Share > **Add to Home Screen**, open the app and sign in.

## Existing data

The first sign-in on a device uploads what is already stored there. Data entered at `localhost` is only
visible at `localhost`, so sign in there once on your computer to bring it into your account.
