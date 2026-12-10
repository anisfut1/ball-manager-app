import * as SecureStore from "expo-secure-store";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { ClubSession } from "@/auth/session-model";
import { detachPush, enablePush, pushPermission, refreshPushRegistration, resetAutoPromptForTests, resetRegistrationCacheForTests, sendPushTest, syncPushOnSignIn } from "./registration";

/** Canal « Vie du club » et demande d'autorisation unique. Jetons factices. */
const mockCalls: string[] = [];
let mockPermission = { granted: false, canAskAgain: true };
let mockAnswer = false;

jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => void mockCalls.push("channel")),
  getPermissionsAsync: jest.fn(async () => mockPermission),
  requestPermissionsAsync: jest.fn(async () => {
    mockCalls.push("request");
    // Android 13 : après un refus, le système permet encore de redemander.
    mockPermission = { granted: mockAnswer, canAskAgain: true };
    return mockPermission;
  }),
  getDevicePushTokenAsync: jest.fn(async () => {
    mockCalls.push("token");
    return { type: "android", data: "fcm-test-token" };
  }),
}));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "1.0.8" }));
jest.mock("@/api/endpoints/auth", () => ({ authApi: { registerPushToken: jest.fn(), removePushToken: jest.fn(async () => undefined), pushTest: jest.fn() } }));
jest.mock("@/api/endpoints/account", () => ({ accountApi: { registerPushToken: jest.fn(), removePushToken: jest.fn(async () => undefined), pushTest: jest.fn(async () => ({ status: "sent", reason: null })) } }));
jest.mock("./apns-environment", () => ({ currentApnsEnvironment: jest.fn(async () => null) }));

const account = { clubSlug: "club-a", secret: "a.b.c", account: { refreshToken: "r", expiresAt: "2099-01-01T00:00:00.000Z", email: "parent@exemple.test" } } as unknown as ClubSession;
const count = (name: string) => mockCalls.filter((call) => call === name).length;

/** Relance de l'app : la mémoire est vidée, le trousseau reste. */
function relaunch() {
  resetAutoPromptForTests();
  resetRegistrationCacheForTests();
  mockCalls.length = 0;
}

beforeEach(async () => {
  relaunch();
  mockPermission = { granted: false, canAskAgain: true };
  mockAnswer = false;
  jest.clearAllMocks();
  await SecureStore.deleteItemAsync("bm.push.asked");
  await SecureStore.deleteItemAsync("bm.push.token-read");
});
afterEach(() => jest.restoreAllMocks());

const on = (os: "ios" | "android") => jest.replaceProperty(Platform, "OS", os);

describe("canal Android", () => {
  beforeEach(() => void on("android"));

  it("« Vie du club », importance haute, son par défaut", async () => {
    await enablePush([account]);
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith("vie-du-club", { name: "Vie du club", importance: 6 });
  });

  it("créé avant la demande d'autorisation, puis avant la lecture du jeton", async () => {
    mockAnswer = true;
    await enablePush([account]);
    expect(mockCalls.indexOf("channel")).toBe(0);
    expect(mockCalls.indexOf("request")).toBeGreaterThan(0);
    expect(mockCalls[mockCalls.indexOf("token") - 1]).toBe("channel");
  });

  it.each([
    ["au démarrage", () => refreshPushRegistration([account])],
    ["au test", () => sendPushTest(account)],
  ])("créé avant la lecture du jeton %s", async (_name, run) => {
    mockPermission = { granted: true, canAskAgain: true };
    await run();
    expect(mockCalls).toEqual(["channel", "token"]);
  });
});

describe("autorisation Android", () => {
  beforeEach(() => void on("android"));

  it("Android 12 et moins : accordée par le système, aucune demande, jeton lu directement", async () => {
    mockPermission = { granted: true, canAskAgain: true };
    await syncPushOnSignIn([account]);
    expect(count("request")).toBe(0);
    expect(count("token")).toBe(1);
  });

  it("Android 12 et moins, notifications coupées : refusée, aucune demande", async () => {
    mockPermission = { granted: false, canAskAgain: false };
    await syncPushOnSignIn([account]);
    expect(await pushPermission()).toBe("denied");
    expect(count("request")).toBe(0);
    expect(count("token")).toBe(0);
  });

  it.each([true, false])("Android 13 : une seule demande, aucune au lancement suivant (accord : %s)", async (answer) => {
    mockAnswer = answer;
    await syncPushOnSignIn([account]);
    expect(count("request")).toBe(1);
    relaunch();
    await syncPushOnSignIn([account]);
    await enablePush([account]);
    expect(count("request")).toBe(0);
  });

  it("refus : état refusé (renvoi vers les paramètres), jeton jamais lu", async () => {
    await syncPushOnSignIn([account]);
    relaunch();
    expect(await pushPermission()).toBe("denied");
    expect(await enablePush([account])).toBe("denied");
    expect(count("token")).toBe(0);
  });

  it("refus puis accord dans les paramètres : accordée, sans redemander", async () => {
    await syncPushOnSignIn([account]);
    relaunch();
    mockPermission = { granted: true, canAskAgain: true };
    await syncPushOnSignIn([account]);
    expect(await pushPermission()).toBe("granted");
    expect(count("token")).toBe(1);
  });
});

describe("déconnexion", () => {
  it("Android sans autorisation : le jeton n'est jamais demandé à Google", async () => {
    on("android");
    await syncPushOnSignIn([account]);
    await detachPush(account);
    expect(Notifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
  });

  it("Android, jeton déjà lu puis autorisation retirée : jeton relu pour le retirer", async () => {
    on("android");
    mockPermission = { granted: true, canAskAgain: true };
    await syncPushOnSignIn([account]);
    relaunch();
    mockPermission = { granted: false, canAskAgain: false };
    await detachPush(account);
    expect(count("token")).toBe(1);
  });

  it("iOS : jeton lu comme avant", async () => {
    on("ios");
    await detachPush(account);
    expect(count("token")).toBe(1);
  });
});

describe("iOS inchangé", () => {
  beforeEach(() => void on("ios"));

  it("même demande, aucun canal, aucun drapeau", async () => {
    mockAnswer = true;
    await syncPushOnSignIn([account]);
    await detachPush(account);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledWith({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
  });
});
