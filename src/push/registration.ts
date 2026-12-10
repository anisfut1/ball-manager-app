import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { authApi } from "@/api/endpoints/auth";
import { accountApi } from "@/api/endpoints/account";
import { secureStorage } from "@/auth/secure-storage";
import type { ClubSession } from "@/auth/session-model";
import { currentApnsEnvironment, type ApnsEnvironment } from "./apns-environment";

/**
 * Notifications APNs et FCM DIRECTES (ball-manager-back, docs/PUSH.md) : jeton
 * natif (`getDevicePushTokenAsync`, PAS le jeton Expo), rattaché à la
 * session d'appareil de CHAQUE club. Aucune infrastructure tierce.
 * La permission n'est jamais demandée au lancement à froid : la fenêtre
 * système s'ouvre d'elle-même juste APRÈS connexion (`syncPushOnSignIn`),
 * une seule fois ; ensuite tout se règle dans le profil.
 */
export type PushPermission = "granted" | "denied" | "undetermined" | "unavailable";

const ANDROID_CHANNEL = "vie-du-club";
/** Android : la demande d'autorisation a déjà été faite. */
const ASKED_KEY = "bm.push.asked";
/** Android : le jeton a déjà été demandé à Firebase (donc après autorisation). */
const TOKEN_READ_KEY = "bm.push.token-read";

const supported = () => Platform.OS === "ios" || Platform.OS === "android";
const devicePlatform = (): "ios" | "android" => (Platform.OS === "android" ? "android" : "ios");
const flagged = async (key: string) => (await secureStorage.get(key).catch(() => null)) === "1";

/**
 * Android : sans canal, la fenêtre d'autorisation ne s'ouvre pas (Android 13) et
 * aucun jeton n'est délivré. Création sans effet s'il existe déjà.
 */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, { name: "Vie du club", importance: Notifications.AndroidImportance.HIGH });
}

export async function pushPermission(): Promise<PushPermission> {
  if (!supported()) return "unavailable";
  const status = await Notifications.getPermissionsAsync();
  if (status.granted) return "granted";
  if (!status.canAskAgain) return "denied";
  // Android 13 permet de redemander après un refus : l'app ne le fait pas.
  if (Platform.OS === "android" && (await flagged(ASKED_KEY))) return "denied";
  return "undetermined";
}

/** Seul accès au jeton natif ; il n'est jamais transformé. */
async function readDeviceToken(): Promise<string | null> {
  await ensureAndroidChannel();
  const token = await Notifications.getDevicePushTokenAsync();
  if (Platform.OS === "android") await secureStorage.set(TOKEN_READ_KEY, "1");
  return typeof token.data === "string" ? token.data : null;
}

/** Jetons déjà envoyés (par club) : pas de boucle d'enregistrement. */
const registered = new Map<string, string>();

export function registrationKey(token: string, environment: ApnsEnvironment | "android"): string {
  return `${environment}:${token}`;
}

/** Clubs quittés : plus aucun envoi jusqu'à la prochaine connexion. */
const blocked = new Set<string>();
/** Change à chaque oubli ou reconnexion d'un club : un appel commencé avant est périmé. */
const generations = new Map<string, number>();
const generationOf = (clubSlug: string) => generations.get(clubSlug) ?? 0;
const nextGeneration = (clubSlug: string) => void generations.set(clubSlug, generationOf(clubSlug) + 1);

/** Début d'une déconnexion : l'écouteur de jeton ne doit plus rien enregistrer pour ce club. */
export function blockPush(clubSlug: string): void {
  blocked.add(clubSlug);
}

/** Nouvelle connexion à ce club. */
export function allowPush(clubSlug: string): void {
  blocked.delete(clubSlug);
  nextGeneration(clubSlug);
}

/** `environment` : APNs seulement (absent sur Android). */
async function sendToken(session: ClubSession, token: string, environment: ApnsEnvironment | undefined): Promise<void> {
  const key = registrationKey(token, environment ?? "android");
  if (blocked.has(session.clubSlug) || registered.get(session.clubSlug) === key) return;
  const generation = generationOf(session.clubSlug);
  const body = { token, platform: devicePlatform(), ...(environment ? { environment } : {}), appVersion: Application.nativeApplicationVersion ?? undefined };
  // Compte : jeton rattaché au compte (les autres comptes de la famille ont le leur) ; sinon à la session d'appareil.
  if (session.account) await accountApi.registerPushToken(session.clubSlug, session.secret, body);
  else await authApi.registerPushToken(session.clubSlug, session.secret, body);
  if (generationOf(session.clubSlug) === generation) registered.set(session.clubSlug, key);
}

export async function registerToken(sessions: ClubSession[], token: string): Promise<void> {
  const environment = Platform.OS === "android" ? undefined : await currentApnsEnvironment();
  // iOS sans environnement APNs (simulateur) : rien à enregistrer.
  if (environment === null) return;
  await Promise.all(sessions.map((s) => sendToken(s, token, environment).catch(() => undefined)));
}

/** Geste de l'utilisateur : demande la permission, puis enregistre le jeton pour chaque club. */
export async function enablePush(sessions: ClubSession[]): Promise<PushPermission> {
  if (!supported()) return "unavailable";
  await ensureAndroidChannel();
  let permission = await pushPermission();
  if (permission === "undetermined") {
    if (Platform.OS === "android") await secureStorage.set(ASKED_KEY, "1");
    const result = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
    permission = result.granted ? "granted" : "denied";
  }
  if (permission !== "granted") return permission;
  const token = await readDeviceToken();
  if (token) await registerToken(sessions, token);
  return "granted";
}

/** Au démarrage : permission déjà accordée → le jeton peut avoir changé (réinstallation, restauration). */
export async function refreshPushRegistration(sessions: ClubSession[]): Promise<void> {
  if (sessions.length === 0 || (await pushPermission()) !== "granted") return;
  const token = await readDeviceToken().catch(() => null);
  if (token) await registerToken(sessions, token);
}

/**
 * Une seule demande automatique par lancement. D'un lancement à l'autre, iOS ne
 * la réaffiche jamais après une réponse ; sur Android, `ASKED_KEY` l'empêche.
 */
let autoPromptStarted = false;

/**
 * Dès qu'une session existe : permission jamais demandée → fenêtre système
 * tout de suite ; déjà accordée → jeton remis à jour ; refusée → rien.
 */
export async function syncPushOnSignIn(sessions: ClubSession[]): Promise<void> {
  if (sessions.length === 0) return;
  const permission = await pushPermission();
  if (permission === "granted") return refreshPushRegistration(sessions);
  if (permission !== "undetermined" || autoPromptStarted) return;
  autoPromptStarted = true;
  await enablePush(sessions);
}

/** Réservé aux tests. */
export function resetAutoPromptForTests(): void {
  autoPromptStarted = false;
}

/** État local seulement (aucun appel réseau) : le jeton de ce club n'est plus considéré comme enregistré. */
export function forgetPushRegistration(clubSlug: string): void {
  registered.delete(clubSlug);
  nextGeneration(clubSlug);
}

/** Plus de notifications de ce club sur cet appareil (déconnexion, ou choix dans le profil). */
export async function detachPush(session: ClubSession): Promise<void> {
  const token = registeredToken(session.clubSlug);
  forgetPushRegistration(session.clubSlug);
  const generation = generationOf(session.clubSlug);
  // Reconnecté entre-temps : retirer le jeton couperait la nouvelle session.
  const outdated = () => generationOf(session.clubSlug) !== generation;
  if (session.account) {
    // Android : sans lecture antérieure, aucun jeton n'est connu du serveur, et en demander un enverrait un identifiant à Google sans autorisation.
    const mayRead = Platform.OS !== "android" || (await flagged(TOKEN_READ_KEY));
    const current = token ?? (mayRead ? await readDeviceToken().catch(() => null) : null);
    if (current && !outdated()) await accountApi.removePushToken(session.clubSlug, session.secret, current, devicePlatform()).catch(() => undefined);
    return;
  }
  if (!outdated()) await authApi.removePushToken(session.clubSlug, session.secret).catch(() => undefined);
}

/** Jeton push déjà envoyé pour ce club (null si aucun). */
export function registeredToken(clubSlug: string): string | null {
  const key = registered.get(clubSlug);
  return key ? key.slice(key.indexOf(":") + 1) : null;
}

/** Notification de test vers CE téléphone (compte : le jeton de l'appareil est nécessaire). */
export async function sendPushTest(session: ClubSession) {
  if (!session.account) return authApi.pushTest(session.clubSlug, session.secret);
  const token = registeredToken(session.clubSlug) ?? (await readDeviceToken().catch(() => null));
  if (!token) return { status: "no_token" as const, reason: null };
  return accountApi.pushTest(session.clubSlug, session.secret, token, devicePlatform());
}

/** Réservé aux tests. */
export function resetRegistrationCacheForTests(): void {
  registered.clear();
  blocked.clear();
  generations.clear();
}
