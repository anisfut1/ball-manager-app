import { readFileSync } from "fs";
import { resolve } from "path";
import type { ConfigContext } from "expo/config";
import type { AndroidConfig } from "expo/config-plugins";
import appConfig from "../../app.config";
import { disableFirebaseAutoInit } from "../../plugins/withFirebaseAutoInitDisabled";

/** Firebase Cloud Messaging (Android) : ce qui ne se voit qu'au build doit être testable sans build. */
const evaluate = () => appConfig({ config: {} } as ConfigContext);

const VARIABLES = ["GOOGLE_SERVICES_JSON", "EAS_BUILD", "EAS_BUILD_PLATFORM"] as const;
const initial = Object.fromEntries(VARIABLES.map((name) => [name, process.env[name]]));

function setEnv(values: Partial<Record<(typeof VARIABLES)[number], string>>) {
  for (const name of VARIABLES) {
    if (values[name] === undefined) delete process.env[name];
    else process.env[name] = values[name];
  }
}

afterAll(() => setEnv(initial));

describe("google-services.json", () => {
  it("lu depuis la variable de type fichier GOOGLE_SERVICES_JSON", () => {
    setEnv({ GOOGLE_SERVICES_JSON: "/chemin/factice/google-services.json" });
    expect(evaluate().android?.googleServicesFile).toBe("/chemin/factice/google-services.json");
  });

  it("build EAS Android sans la variable : erreur claire", () => {
    setEnv({ EAS_BUILD: "true", EAS_BUILD_PLATFORM: "android" });
    expect(evaluate).toThrow(/GOOGLE_SERVICES_JSON/);
  });

  it.each([
    ["build EAS iOS", { EAS_BUILD: "true", EAS_BUILD_PLATFORM: "ios" }],
    ["usage local", {}],
    ["lecture de la config par EAS CLI avant l'envoi", { EAS_BUILD_PLATFORM: "android" }],
  ])("%s sans la variable : aucune erreur, aucun fichier déclaré", (_name, env) => {
    setEnv(env);
    expect(evaluate().android).not.toHaveProperty("googleServicesFile");
  });

  it("est ignoré par git", () => {
    expect(readFileSync(resolve(__dirname, "../../.gitignore"), "utf8").split("\n")).toContain("google-services.json");
  });
});

describe("eas.json — environnement des variables", () => {
  const eas = JSON.parse(readFileSync(resolve(__dirname, "../../eas.json"), "utf8")) as { build: Record<string, { environment?: string }> };
  it.each(["development", "preview", "production"])("le profil %s lit l'environnement du même nom", (name) => {
    expect(eas.build[name]?.environment).toBe(name);
  });
});

describe("initialisation automatique de Firebase désactivée", () => {
  type Manifest = AndroidConfig.Manifest.AndroidManifest;
  const manifest = (metaData: Record<string, string>[] = []) =>
    ({ manifest: { $: { "xmlns:android": "http://schemas.android.com/apk/res/android" }, application: [{ $: { "android:name": ".MainApplication" }, "meta-data": metaData.map(($) => ({ $ })) }] } }) as unknown as Manifest;
  const entries = (m: Manifest) => (m.manifest.application?.[0]?.["meta-data"] ?? []).map((item) => item.$ as Record<string, string>);
  const expected = [
    { "android:name": "firebase_messaging_auto_init_enabled", "android:value": "false", "tools:replace": "android:value" },
    { "android:name": "firebase_analytics_collection_deactivated", "android:value": "true", "tools:replace": "android:value" },
  ];

  it("le plugin local est déclaré", () => {
    setEnv({});
    expect(evaluate().plugins).toContain("./plugins/withFirebaseAutoInitDisabled");
  });

  it("pose les deux meta-data, prioritaires sur celles d'une librairie", () => {
    const result = disableFirebaseAutoInit(manifest());
    expect(entries(result)).toEqual(expected);
    expect((result.manifest.$ as Record<string, string>)["xmlns:tools"]).toBe("http://schemas.android.com/tools");
  });

  it("meta-data déjà présente avec une autre valeur : remplacée, jamais en double", () => {
    const result = disableFirebaseAutoInit(disableFirebaseAutoInit(manifest([{ "android:name": "firebase_messaging_auto_init_enabled", "android:value": "true" }])));
    expect(entries(result)).toEqual(expected);
  });
});
