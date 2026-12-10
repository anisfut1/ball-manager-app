import { act } from "@testing-library/react-native";
import { accountClub, installNetwork, linkClub, mountSession, session, settle, stateOf, storedState } from "@/test-support/session";
import { setApiClientForTests } from "@/api/client";
import { secureStorage } from "./secure-storage";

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

beforeEach(async () => {
  await secureStorage.remove("bm.revocations.v1");
});
afterEach(() => {
  setApiClientForTests(null);
  jest.restoreAllMocks();
});

describe("déconnexion d'un compte avec réseau", () => {
  it("ferme la session de ce club seulement", async () => {
    const calls = installNetwork();
    await mountSession(stateOf(accountClub("club-a"), accountClub("club-b")));
    await act(() => session().logout("club-a"));
    await settle();
    expect(calls.filter((c) => c.path === SIGN_OUT).map((c) => c.body)).toEqual([{ refreshToken: "refresh-club-a" }]);
    expect(Object.keys((await storedState()).clubs)).toEqual(["club-b"]);
  });

  it("rafraîchissement en cours : attendu, puis le dernier jeton est envoyé", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const calls = installNetwork(async (call) => {
      if (call.path !== "/v1/account/refresh") return undefined;
      await gate;
      return { status: 200, body: { accessToken: "jwt.new.sig", refreshToken: "refresh-nouveau", expiresAt: "2099-01-01T00:00:00Z" } };
    });
    await mountSession(stateOf(accountClub("club-a", "refresh-ancien", "2000-01-01T00:00:00Z")));
    let done: Promise<void>;
    await act(async () => {
      done = session().logout("club-a");
    });
    await settle();
    expect(calls.some((c) => c.path === SIGN_OUT)).toBe(false);
    await act(async () => {
      release();
      await done;
    });
    await settle();
    expect(calls.filter((c) => c.path === SIGN_OUT).map((c) => c.body)).toEqual([{ refreshToken: "refresh-nouveau" }]);
    expect(calls.filter((c) => c.path === "/v1/account/refresh")).toHaveLength(1);
    expect((await storedState()).clubs).toEqual({});
  });
});

describe("revalidation en cours pendant la déconnexion", () => {
  it("le club quitté n'est pas réécrit quand la revalidation se termine", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    installNetwork(async (call) => {
      if (call.method === "GET" && call.path.endsWith("/club-b/auth/session")) await gate;
      return undefined;
    });
    await mountSession(stateOf(accountClub("club-a"), linkClub("club-b")));
    await act(() => session().logout("club-a"));
    await act(async () => release());
    await settle();
    expect(Object.keys((await storedState()).clubs)).toEqual(["club-b"]);
    expect(Object.keys(session().state.clubs)).toEqual(["club-b"]);
  });
});
