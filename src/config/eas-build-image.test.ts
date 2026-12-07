import { readFileSync } from "fs";
import { resolve } from "path";

/**
 * Garde-fou de build (iOS 27) : l'image EAS ne se voit qu'au build, elle doit
 * être testable sans build.
 */
// Xcode 26.6 : SDK 57 n'active pas les scènes UIKit exigées par iOS 27 avec Xcode 27. À retirer à la montée vers SDK 58.
const EXPECTED_IOS_IMAGE = "sdk-57";

const EXPECTED_ANDROID_IMAGE = "sdk-57";

type BuildProfile = { ios?: { image?: string; simulator?: boolean }; android?: { image?: string } };

const easJson = JSON.parse(readFileSync(resolve(__dirname, "../../eas.json"), "utf8")) as {
  build: Record<string, BuildProfile>;
};

describe("eas.json — images de build", () => {
  it("contient les profils development, preview et production", () => {
    expect(Object.keys(easJson.build)).toEqual(
      expect.arrayContaining(["development", "preview", "production"]),
    );
  });

  // Toutes les clés de `build` : un profil ajouté plus tard est couvert aussi.
  it.each(Object.keys(easJson.build))("fixe l'image du profil %s", (name) => {
    expect(easJson.build[name]?.ios?.image).toBe(EXPECTED_IOS_IMAGE);
  });

  it.each(Object.keys(easJson.build))("fixe aussi l'image Android du profil %s", (name) => {
    expect(easJson.build[name]?.android?.image).toBe(EXPECTED_ANDROID_IMAGE);
  });

  it("garde le profil development sur appareil (ios.simulator à false)", () => {
    expect(easJson.build.development?.ios?.simulator).toBe(false);
  });
});
