import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Configuration Expo de l'app Ball Manager (docs/MOBILE_ARCHITECTURE.md).
 *
 * Identité Apple déjà enregistrée (ne pas changer) : Team ID YFZ72KY47V,
 * Bundle ID fr.ballmanager.app — le fichier AASA servi par ball-manager-web
 * déclare `YFZ72KY47V.fr.ballmanager.app`.
 *
 * Variantes (EAS, variable APP_VARIANT) :
 *  - development : Development Client, entitlement APNs « development » ;
 *  - preview / production : entitlement APNs « production » (TestFlight, App Store).
 * L'environnement APNs RÉEL d'un jeton est relu à l'exécution
 * (src/push/apns-environment.ts), jamais déduit de cette variable.
 */
const VARIANT =
  process.env.APP_VARIANT === "development"
    ? "development"
    : process.env.APP_VARIANT === "preview"
      ? "preview"
      : "production";

/** Domaines Universal Links : uniquement ceux où l'AASA répond réellement (voir docs/UNIVERSAL_LINKS.md). */
const ASSOCIATED_DOMAINS = (
  process.env.BM_ASSOCIATED_DOMAINS ?? "www.ball-manager.fr"
)
  .split(",")
  .map((d: string) => d.trim())
  .filter(Boolean);

/**
 * `google-services.json` (FCM) : fourni par la variable EAS de type fichier
 * GOOGLE_SERVICES_JSON, jamais versionné. Exigé sur le serveur de build Android
 * seulement : EAS CLI ne peut pas lire cette variable secrète en local.
 */
function googleServicesFile(): string | undefined {
  const file = process.env.GOOGLE_SERVICES_JSON;
  if (
    !file &&
    process.env.EAS_BUILD === "true" &&
    process.env.EAS_BUILD_PLATFORM === "android"
  ) {
    throw new Error(
      "Build Android : la variable EAS GOOGLE_SERVICES_JSON (fichier) est absente de l'environnement du profil.",
    );
  }
  return file || undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Ball Manager",
  slug: "ball-manager-app",
  // Projet EAS @rmessas-team/ball-manager-app (créé le 2026-10-13). Valeurs publiques, pas des secrets.
  owner: "rmessas-team",
  version: "1.0.10",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "ballmanager",
  userInterfaceStyle: "light",
  ios: {
    bundleIdentifier: "fr.ballmanager.app",
    appleTeamId: "YFZ72KY47V",
    supportsTablet: false,
    associatedDomains: ASSOCIATED_DOMAINS.map((d: string) => `applinks:${d}`),
    config: { usesNonExemptEncryption: false },
    // Raisons des « required reason APIs » du socle React Native / Expo (docs/APP_STORE.md).
    // À confirmer avec le courriel d'Apple après le premier envoi TestFlight.
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults",
          NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
        },
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp",
          NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"],
        },
        {
          NSPrivacyAccessedAPIType:
            "NSPrivacyAccessedAPICategorySystemBootTime",
          NSPrivacyAccessedAPITypeReasons: ["35F9.1"],
        },
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace",
          NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"],
        },
      ],
    },
    infoPlist: {
      CFBundleDevelopmentRegion: "fr",
      CFBundleAllowMixedLocalizations: true,
    },
  },
  android: {
    package: "fr.ballmanager.app",
    ...(googleServicesFile()
      ? { googleServicesFile: googleServicesFile() }
      : {}),
    // Retour SSO `fr.ballmanager.app://auth/callback` (src/auth/callback.ts), en plus de `scheme`.
    // Ici et pas dans `scheme` : iOS déclare déjà ce schéma via le Bundle ID.
    scheme: "fr.ballmanager.app",
    // Pas de sauvegarde automatique Google Drive des données de l'app (jeton de session d'appareil
    // compris) : A3, docs/AUDIT_SECURITE_2026-11.md.
    allowBackup: false,
    // Ajoutées par le gabarit Expo et des dépendances, sans usage dans l'app.
    blockedPermissions: [
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
    adaptiveIcon: {
      backgroundColor: "#111111",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
  },
  plugins: [
    "./plugins/withFirebaseAutoInitDisabled",
    "expo-router",
    // Pas de biométrie : aucune permission Face ID déclarée.
    ["expo-secure-store", { faceIDPermission: false }],
    [
      "expo-notifications",
      {
        mode: VARIANT === "development" ? "development" : "production",
        // Android : icône blanche, teinte d'accent du thème (src/design/accent.ts) et canal par défaut.
        icon: "./assets/images/notification-icon.png",
        color: "#B8460F",
        defaultChannel: "vie-du-club",
      },
    ],
    [
      "expo-splash-screen",
      {
        // Logo BM sur tuile noire, posé sur le même noir : aucun bord visible.
        backgroundColor: "#111111",
        image: "./assets/images/splash-icon.png",
        imageWidth: 160,
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
    reactCompiler: true,
  },
  extra: {
    variant: VARIANT,
    eas: { projectId: "5b55c4d4-edf4-401e-80ff-9728352ccb6b" },
  },
});
