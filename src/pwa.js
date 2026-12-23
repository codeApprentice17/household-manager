import { installCard } from "./ui/install.js";

// Lets the app open without a connection. Browsers only allow this over HTTPS or on localhost.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((error) => console.warn("Offline support is unavailable:", error));
}

// On a phone's browser, how to add the app to the home screen
const install = installCard("Household Manager");
if (install) document.body.prepend(install);
