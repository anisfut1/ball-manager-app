import * as Application from "expo-application";
import * as Device from "expo-device";
import { Platform } from "react-native";

export type ApnsEnvironment = "development" | "production";

/**
 * Environnement APNs RÉEL du jeton, lu dans le profil de signature de l'app
 * (entitlement `aps-environment`) — jamais déduit de `__DEV__`/NODE_ENV
 * (un jeton sandbox déclaré production ne recevrait aucune notification).
 */
export function toApnsEnvironment(value: unknown): ApnsEnvironment | null {
  return value === "development" || value === "production" ? value : null;
}

/**
 * `expo-application` lit `embedded.mobileprovision`. Apple RETIRE ce fichier
 * des apps installées depuis l'App Store ou TestFlight : la lecture renvoie
 * alors `null` sur un vrai iPhone. Ces builds sont toujours signés pour
 * l'APNs production, donc vrai appareil sans profil → `production`.
 * Simulateur → `null` (il ne s'enregistre pas auprès d'APNs).
 * Sans ce repli, aucun iPhone App Store/TestFlight n'enregistrait son jeton.
 */
export function resolveApnsEnvironment(fromProfile: unknown, isDevice: boolean): ApnsEnvironment | null {
  return toApnsEnvironment(fromProfile) ?? (isDevice ? "production" : null);
}

export async function currentApnsEnvironment(): Promise<ApnsEnvironment | null> {
  if (Platform.OS !== "ios") return null;
  const fromProfile = await Application.getIosPushNotificationServiceEnvironmentAsync().catch(() => null);
  return resolveApnsEnvironment(fromProfile, Device.isDevice);
}
