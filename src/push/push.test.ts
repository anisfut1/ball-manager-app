import { resolveApnsEnvironment, toApnsEnvironment } from "./apns-environment";
import { notificationPath } from "./notification-path";
import { registrationKey } from "./registration";

const note = (trigger: unknown, data: Record<string, unknown> | null = null) => ({ request: { content: { data }, trigger } });

describe("destination d'une notification", () => {
  it("payload APNs brut du backend (`path` au premier niveau) — lu dans trigger.payload", () => {
    expect(notificationPath(note({ type: "push", payload: { aps: { alert: { title: "t" } }, path: "/public/sc-sete/matchs/m1#convocation" } }))).toBe("/public/sc-sete/matchs/m1#convocation");
  });
  it("replis : content.data.path, puis payload.body.path (convention Expo)", () => {
    expect(notificationPath(note({ type: "push" }, { path: "/public/a/accueil" }))).toBe("/public/a/accueil");
    expect(notificationPath(note({ type: "push", payload: { body: { path: "/public/a/derogations/r1" } } }))).toBe("/public/a/derogations/r1");
  });
  it("jamais une destination hors de l'espace public ou absurde", () => {
    expect(notificationPath(note({ type: "push", payload: { path: "https://evil.example" } }))).toBeNull();
    expect(notificationPath(note({ type: "push", payload: { path: 42 } }))).toBeNull();
    expect(notificationPath(note(null))).toBeNull();
  });
});

describe("environnement APNs", () => {
  it("seules les valeurs Apple sont acceptées ; simulateur (null) → pas d'enregistrement", () => {
    expect(toApnsEnvironment("production")).toBe("production");
    expect(toApnsEnvironment("development")).toBe("development");
    expect(toApnsEnvironment(null)).toBeNull();
    expect(toApnsEnvironment("sandbox")).toBeNull();
  });
  it("App Store / TestFlight : pas de profil embarqué sur un vrai iPhone → production", () => {
    expect(resolveApnsEnvironment(null, true)).toBe("production");
    expect(resolveApnsEnvironment("development", true)).toBe("development");
    expect(resolveApnsEnvironment("production", true)).toBe("production");
    expect(resolveApnsEnvironment(null, false)).toBeNull();
  });
  it("même jeton dans un autre environnement = nouvel enregistrement (TestFlight après une build Xcode)", () => {
    expect(registrationKey("abc", "development")).not.toBe(registrationKey("abc", "production"));
  });
});

describe("demande de permission dès la connexion", () => {
  const session = { clubSlug: "sc-sete", secret: "s", account: null } as never;
  beforeEach(() => {
    jest.resetModules();
  });
  const load = (permissions: { granted: boolean; canAskAgain: boolean }) => {
    const requestPermissionsAsync = jest.fn(async () => ({ granted: false }));
    jest.doMock("expo-notifications", () => ({ getPermissionsAsync: async () => permissions, requestPermissionsAsync, getDevicePushTokenAsync: async () => ({ data: 1 }) }));
    jest.doMock("react-native", () => ({ Platform: { OS: "ios" } }));
    jest.doMock("expo-application", () => ({}));
    jest.doMock("@/api/endpoints/auth", () => ({ authApi: {} }));
    jest.doMock("@/api/endpoints/account", () => ({ accountApi: {} }));
    jest.doMock("./apns-environment", () => ({ currentApnsEnvironment: async () => null }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("./registration") as typeof import("./registration");
    return { mod, requestPermissionsAsync };
  };
  it("jamais demandée → fenêtre système une seule fois, pas à chaque changement de session", async () => {
    const { mod, requestPermissionsAsync } = load({ granted: false, canAskAgain: true });
    await mod.syncPushOnSignIn([session]);
    await mod.syncPushOnSignIn([session]);
    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
  it("refusée, ou personne de connecté → aucune fenêtre", async () => {
    const refused = load({ granted: false, canAskAgain: false });
    await refused.mod.syncPushOnSignIn([session]);
    expect(refused.requestPermissionsAsync).not.toHaveBeenCalled();
    jest.resetModules();
    const none = load({ granted: false, canAskAgain: true });
    await none.mod.syncPushOnSignIn([]);
    expect(none.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
