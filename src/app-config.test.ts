import type { ConfigContext } from "expo/config";
import appConfig from "../app.config";

/**
 * Garde-fou de configuration native (A3, audit sécurité 2026-11) : les réglages
 * qui ne se voient qu'au build doivent être testables sans build.
 */
const config = appConfig({ config: {} } as ConfigContext);

describe("app.config — Android", () => {
  it("désactive la sauvegarde automatique des données (allowBackup: false)", () => {
    expect(config.android?.allowBackup).toBe(false);
  });

  it("garde l'identifiant de paquet attendu", () => {
    expect(config.android?.package).toBe("fr.ballmanager.app");
  });

  // Le retour SSO est `fr.ballmanager.app://auth/callback` (src/auth/callback.ts). iOS déclare déjà
  // ce schéma via le Bundle ID : le déclarer dans `scheme` l'y mettrait en double.
  it("déclare le schéma du retour SSO sur Android, en plus de `ballmanager`", () => {
    expect(config.scheme).toBe("ballmanager");
    expect([config.android?.scheme ?? []].flat()).toContain("fr.ballmanager.app");
  });

  it("bloque les permissions de superposition et de stockage, inutilisées", () => {
    expect([...(config.android?.blockedPermissions ?? [])].sort()).toEqual([
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ]);
  });
});

describe("app.config — iOS", () => {
  it("garde le Bundle ID et le Team ID enregistrés chez Apple", () => {
    expect(config.ios?.bundleIdentifier).toBe("fr.ballmanager.app");
    expect(config.ios?.appleTeamId).toBe("YFZ72KY47V");
  });

  it("n'utilise que le chiffrement exempté", () => {
    expect(config.ios?.config?.usesNonExemptEncryption).toBe(false);
  });
});

describe("app.config — version", () => {
  it("vaut 1.0.10 (le numéro de build est géré par EAS)", () => {
    expect(config.version).toBe("1.0.10");
  });
});
