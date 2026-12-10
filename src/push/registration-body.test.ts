import * as Notifications from "expo-notifications";
import createClient from "openapi-fetch";
import { Platform } from "react-native";
import { setApiClientForTests } from "@/api/client";
import type { paths } from "@/api/generated/schema";
import type { ClubSession } from "@/auth/session-model";
import { currentApnsEnvironment } from "./apns-environment";
import { detachPush, registerToken, registeredToken, resetRegistrationCacheForTests, sendPushTest } from "./registration";

/** Corps réellement envoyés au back, selon la plateforme. Réseau simulé, jetons factices. */
const IOS_TOKEN = "a".repeat(64);
/** Un jeton FCM est sensible à la casse et contient « : » : il part tel quel. */
const FCM_TOKEN = "Fcm-Test-Token:AbC_zzzzzzzzzzzz";
let mockToken = IOS_TOKEN;

jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ data: mockToken })),
}));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "1.0.8" }));
jest.mock("./apns-environment", () => ({ currentApnsEnvironment: jest.fn(async () => "production") }));

const base = { accentColor: null, timezone: "Europe/Paris", people: [], activeLicencieId: null };
const LINK: ClubSession = { ...base, clubSlug: "club-a", clubName: "Club A", secret: "bmd_secret-factice" };
const ACCOUNT: ClubSession = { ...base, clubSlug: "club-b", clubName: "Club B", secret: "a.b.c", account: { refreshToken: "r", expiresAt: "2099-01-01T00:00:00.000Z", email: "parent@exemple.test" } };

let sent: { method: string; path: string; body: unknown }[];

beforeEach(() => {
  sent = [];
  jest.clearAllMocks();
  resetRegistrationCacheForTests();
  const fetchMock = async (request: Request) => {
    const text = await request.text();
    sent.push({ method: request.method, path: new URL(request.url).pathname.replace("/v1/public/clubs/", ""), body: text ? JSON.parse(text) : undefined });
    const test = request.url.endsWith("push-test");
    return new Response(test ? JSON.stringify({ status: "sent", reason: null }) : null, { status: test ? 200 : 204, headers: { "content-type": "application/json" } });
  };
  setApiClientForTests(createClient<paths>({ baseUrl: "https://api.test", fetch: fetchMock as typeof fetch }));
});
afterEach(() => {
  setApiClientForTests(null);
  jest.restoreAllMocks();
});

/** Enregistrement, test puis retrait, pour un lien personnel et pour un compte. */
async function everyRequest() {
  await registerToken([LINK], mockToken);
  await registerToken([ACCOUNT], mockToken);
  await sendPushTest(LINK);
  await sendPushTest(ACCOUNT);
  await detachPush(LINK);
  await detachPush(ACCOUNT);
  return sent;
}

describe("Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android");
    mockToken = FCM_TOKEN;
  });

  it("platform « android », sans environment, jeton intact", async () => {
    const registration = { token: FCM_TOKEN, platform: "android", appVersion: "1.0.8" };
    const reference = { token: FCM_TOKEN, platform: "android" };
    expect(await everyRequest()).toEqual([
      { method: "PUT", path: "club-a/auth/session/push-token", body: registration },
      { method: "PUT", path: "club-b/account/push-token", body: registration },
      { method: "POST", path: "club-a/auth/session/push-test", body: undefined },
      { method: "POST", path: "club-b/account/push-test", body: reference },
      { method: "DELETE", path: "club-a/auth/session/push-token", body: undefined },
      { method: "POST", path: "club-b/account/push-token/remove", body: reference },
    ]);
    expect(currentApnsEnvironment).not.toHaveBeenCalled();
  });

  it("le jeton retenu pour un club garde ses « : »", async () => {
    await registerToken([ACCOUNT], FCM_TOKEN);
    expect(registeredToken("club-b")).toBe(FCM_TOKEN);
  });

  it("même jeton : pas de second envoi", async () => {
    await registerToken([ACCOUNT], FCM_TOKEN);
    await registerToken([ACCOUNT], FCM_TOKEN);
    expect(sent).toHaveLength(1);
  });
});

describe("iOS", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "ios");
    mockToken = IOS_TOKEN;
  });

  it("les corps d'avant, avec en plus platform « ios », et rien d'autre", async () => {
    // Corps envoyés par la version publiée (1.0.7).
    const before = { registration: { token: IOS_TOKEN, environment: "production", appVersion: "1.0.8" }, reference: { token: IOS_TOKEN } };
    const registration = { ...before.registration, platform: "ios" };
    const reference = { ...before.reference, platform: "ios" };
    expect(await everyRequest()).toEqual([
      { method: "PUT", path: "club-a/auth/session/push-token", body: registration },
      { method: "PUT", path: "club-b/account/push-token", body: registration },
      { method: "POST", path: "club-a/auth/session/push-test", body: undefined },
      { method: "POST", path: "club-b/account/push-test", body: reference },
      { method: "DELETE", path: "club-a/auth/session/push-token", body: undefined },
      { method: "POST", path: "club-b/account/push-token/remove", body: reference },
    ]);
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
  });

  it("simulateur (aucun environnement APNs) : toujours rien d'envoyé", async () => {
    jest.mocked(currentApnsEnvironment).mockResolvedValueOnce(null);
    await registerToken([LINK], IOS_TOKEN);
    expect(sent).toEqual([]);
  });
});
