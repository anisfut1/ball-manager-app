import { readFileSync } from "fs";
import { resolve } from "path";

/**
 * Garde-fou d'envoi Google Play : piste interne et brouillon, rien n'est publié sans geste dans la
 * Play Console. La clé de compte de service vit dans les credentials EAS, jamais dans le dépôt.
 */
const easJson = JSON.parse(readFileSync(resolve(__dirname, "../../eas.json"), "utf8")) as {
  submit?: { production?: { android?: Record<string, unknown> } };
};

describe("eas.json — soumission Android", () => {
  const android = easJson.submit?.production?.android;

  it("envoie sur la piste de test interne, en brouillon", () => {
    expect(android).toEqual({ track: "internal", releaseStatus: "draft" });
  });

  it("ne référence aucune clé de compte de service locale", () => {
    expect(android).toBeDefined();
    expect(android).not.toHaveProperty("serviceAccountKeyPath");
  });
});
