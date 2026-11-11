import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type FirebaseConfiguration = {
  hosting?: {
    public?: string;
    rewrites?: Array<{ source: string; destination: string }>;
  };
};

const firebaseConfiguration = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../firebase.json", import.meta.url)), "utf8"),
) as FirebaseConfiguration;

describe("Firebase Hosting configuration", () => {
  it("serves the Vite production build from dist", () => {
    expect(firebaseConfiguration.hosting?.public).toBe("dist");
  });

  it("rewrites application routes to the single-page app entry point", () => {
    expect(firebaseConfiguration.hosting?.rewrites).toContainEqual({
      source: "**",
      destination: "/index.html",
    });
  });
});
