import { act } from "@testing-library/react-native";
import { accountClub, foreground, installNetwork, linkClub, mountSession, session, settle, stateOf, storedState, type Reply, type NetworkCall } from "@/test-support/session";
import { setApiClientForTests } from "@/api/client";
import { REVOCATIONS_ENTRY } from "./revocations";
import { secureStorage } from "./secure-storage";
import { SESSION_KEY } from "./session-repository";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  addPushTokenListener: () => ({ remove: () => undefined }),
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  addNotificationResponseReceivedListener: () => ({ remove: () => undefined }),
  getLastNotificationResponseAsync: async () => null,
  getPermissionsAsync: async () => ({ granted: false, canAskAgain: false }),
}));

const SIGN_OUT = "/v1/account/sign-out";
const REFRESH = "/v1/account/refresh";
let online: boolean;
const network = (extra: (call: NetworkCall) => Reply = () => undefined) => installNetwork((call) => (online ? extra(call) : "offline"));
const pending = async () => JSON.parse((await secureStorage.get(REVOCATIONS_ENTRY)) ?? "[]") as { type: string; clubSlug: string; secret: string }[];
const logout = async (slug: string) => {
  await act(() => session().logout(slug));
  await settle();
};

beforeEach(async () => {
  online = true;
  await secureStorage.remove(REVOCATIONS_ENTRY);
});
afterEach(() => {
  setApiClientForTests(null);
  jest.restoreAllMocks();
});

describe("compte avec réseau", () => {
  it("aucune entrée en attente à la fin", async () => {
    const calls = network();
    await mountSession(stateOf(accountClub("club-a")));
    await logout("club-a");
    expect(calls.filter((c) => c.path === SIGN_OUT)).toHaveLength(1);
    expect(await pending()).toEqual([]);
  });
});

describe("compte hors ligne", () => {
  it("déconnecté tout de suite, entrée créée, puis session fermée au premier plan sans reconnecter l'interface", async () => {
    const calls = network();
    await mountSession(stateOf(accountClub("club-a")));
    online = false;
    await logout("club-a");
    expect(session().status).toBe("UNAUTHENTICATED");
    expect((await storedState()).clubs).toEqual({});
    expect(await pending()).toMatchObject([{ type: "account", clubSlug: "club-a", secret: "refresh-club-a" }]);

    online = true;
    calls.length = 0;
    await foreground();
    expect(calls.map((c) => c.path)).toEqual([SIGN_OUT]);
    expect(await pending()).toEqual([]);
    expect(session().status).toBe("UNAUTHENTICATED");
    expect((await storedState()).clubs).toEqual({});
  });

  it("l'écran n'attend pas le serveur", async () => {
    let release!: () => void;
    const gate = new Promise<Reply>((resolve) => (release = () => resolve(undefined)));
    installNetwork((call) => (call.path === SIGN_OUT ? gate : undefined));
    await mountSession(stateOf(accountClub("club-a")));
    await logout("club-a");
    expect(session().status).toBe("UNAUTHENTICATED");
    expect(await pending()).toHaveLength(1);
    await act(async () => release());
    await settle();
  });

  it("jeton d'accès expiré et révocation en attente : /refresh n'est jamais appelé", async () => {
    const calls = network();
    online = false;
    await mountSession(stateOf(accountClub("club-a", "refresh-fictif", "2000-01-01T00:00:00Z")));
    await logout("club-a");
    calls.length = 0;
    online = true;
    await foreground();
    expect(calls.map((c) => c.path)).toEqual([SIGN_OUT]);
    expect(calls.some((c) => c.path === REFRESH)).toBe(false);
  });
});

describe("lien personnel hors ligne", () => {
  it("le DELETE …/auth/session est rejoué avec le secret de la session quittée", async () => {
    const calls = network();
    await mountSession(stateOf(linkClub("club-a")));
    online = false;
    await logout("club-a");
    expect(session().status).toBe("UNAUTHENTICATED");
    expect(await pending()).toMatchObject([{ type: "link", clubSlug: "club-a" }]);

    online = true;
    calls.length = 0;
    await foreground();
    expect(calls).toMatchObject([{ method: "DELETE", path: "/v1/public/clubs/club-a/auth/session", authorization: `Bearer ${linkClub("club-a").secret}` }]);
    expect(await pending()).toEqual([]);
  });

  it("reconnecté au même club avant le rejeu : un 401 de l'ancienne session ne déconnecte pas la nouvelle", async () => {
    network((call) => (call.method === "DELETE" ? { status: 401, code: "SESSION_REQUIRED" } : undefined));
    await mountSession(stateOf(linkClub("club-a")));
    online = false;
    await logout("club-a");
    online = true;
    await act(() => session().bootstrapFromToken("club-a", "jeton-personnel-fictif"));
    await foreground();
    expect(await pending()).toEqual([]);
    expect(Object.keys(session().state.clubs)).toEqual(["club-a"]);
  });
});

describe("au lancement", () => {
  it("rejoue les révocations en attente", async () => {
    const calls = network();
    await secureStorage.set(REVOCATIONS_ENTRY, JSON.stringify([{ type: "account", clubSlug: "club-a", secret: "refresh-fictif", createdAt: Date.now() }]));
    await mountSession(stateOf());
    expect(calls.map((c) => c.path)).toEqual([SIGN_OUT]);
    expect(await pending()).toEqual([]);
  });

  it("déconnexion interrompue (club encore stocké) : le club est retiré, son jeton n'est pas rafraîchi", async () => {
    const calls = network();
    online = false;
    await secureStorage.set(REVOCATIONS_ENTRY, JSON.stringify([{ type: "account", clubSlug: "club-a", secret: "refresh-club-a", createdAt: Date.now() }]));
    await mountSession(stateOf(accountClub("club-a", "refresh-club-a", "2000-01-01T00:00:00Z")));
    expect(session().state.clubs).toEqual({});
    expect((await storedState()).clubs).toEqual({});
    expect(calls.some((c) => c.path === REFRESH)).toBe(false);
  });
});

describe("plusieurs clubs", () => {
  it("se déconnecter de l'un n'appelle rien pour l'autre", async () => {
    const calls = network();
    await mountSession(stateOf(accountClub("club-a"), linkClub("club-b")));
    calls.length = 0;
    await logout("club-a");
    await foreground();
    expect(calls.filter((c) => c.path === SIGN_OUT).map((c) => c.body)).toEqual([{ refreshToken: "refresh-club-a" }]);
    expect(calls.some((c) => c.path.includes("club-b") && c.method !== "GET")).toBe(false);
    expect(Object.keys(session().state.clubs)).toEqual(["club-b"]);
  });
});

describe("retrait de la dernière personne", () => {
  it("passe par la même déconnexion (session de compte fermée)", async () => {
    const calls = network();
    await mountSession(stateOf(accountClub("club-a")));
    await act(() => session().removePerson("club-a", "lic-club-a"));
    await settle();
    expect(calls.filter((c) => c.path === SIGN_OUT)).toHaveLength(1);
    expect(session().status).toBe("UNAUTHENTICATED");
  });
});

describe("journaux", () => {
  it("ni jeton ni secret dans les logs", async () => {
    const logged: unknown[][] = [];
    for (const level of ["log", "info", "warn", "error", "debug"] as const) jest.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args));
    network((call) => (call.path === SIGN_OUT ? { status: 400, code: "BAD_REQUEST" } : undefined));
    await mountSession(stateOf(accountClub("club-a"), linkClub("club-b")));
    await logout("club-a");
    online = false;
    await logout("club-b");
    online = true;
    await foreground();
    const text = JSON.stringify(logged);
    expect(text).toContain("BAD_REQUEST");
    for (const secret of ["refresh-club-a", "jwt.club-a.sig", linkClub("club-b").secret]) expect(text).not.toContain(secret);
  });
});

describe("trousseau refusant l'écriture au lancement", () => {
  it("l'app démarre tout de même, sans le club quitté", async () => {
    network();
    online = false;
    await secureStorage.set(REVOCATIONS_ENTRY, JSON.stringify([{ type: "account", clubSlug: "club-a", secret: "refresh-club-a", createdAt: Date.now() }]));
    const remove = secureStorage.remove.bind(secureStorage);
    jest.spyOn(secureStorage, "remove").mockImplementation(async (key) => {
      if (key === SESSION_KEY) throw new Error("trousseau");
      await remove(key);
    });
    await mountSession(stateOf(accountClub("club-a")));
    expect(session().status).toBe("UNAUTHENTICATED");
  });
});
