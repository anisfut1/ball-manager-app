import { Platform } from "react-native";
import { act } from "@testing-library/react-native";
import { accountClub, installNetwork, linkClub, mountSession, session, settle, stateOf, type NetworkCall } from "@/test-support/session";
import { push } from "@/test-support/notifications";
import type { AccountSessionDto } from "@/api/endpoints/account";
import { setApiClientForTests } from "@/api/client";
import { secureStorage } from "@/auth/secure-storage";
import { resetAutoPromptForTests, resetRegistrationCacheForTests } from "./registration";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock("expo-notifications", () => jest.requireActual("@/test-support/notifications").notificationsMock);
jest.mock("./apns-environment", () => ({ currentApnsEnvironment: async () => "production" }));

/** Routes d'enregistrement appelées (la lecture du jeton prévient aussi l'écouteur : deux envois identiques possibles). */
const puts = (calls: NetworkCall[]) => [...new Set(calls.filter((c) => c.method === "PUT" && c.path.endsWith("push-token")).map((c) => c.path.replace("/v1/public/clubs/", "")))];
const dto = { accessToken: "jwt.nouveau.sig", refreshToken: "refresh-nouveau", expiresAt: "2099-01-01T00:00:00Z", user: { email: "parent@example.com" } } as AccountSessionDto;

const KINDS = [
  { name: "compte", club: accountClub("club-a"), path: "club-a/account/push-token", signIn: () => session().accountLogin("club-a", dto) },
  { name: "lien personnel", club: linkClub("club-a"), path: "club-a/auth/session/push-token", signIn: () => session().bootstrapFromToken("club-a", "jeton-personnel-fictif") },
];

beforeEach(async () => {
  push.reset();
  resetRegistrationCacheForTests();
  resetAutoPromptForTests();
  await secureStorage.remove("bm.revocations.v1");
  await secureStorage.remove("bm.push.token-read");
});
afterEach(() => {
  setApiClientForTests(null);
  jest.restoreAllMocks();
});

describe.each(["ios", "android"] as const)("réenregistrement après connexion, sans relancer l'app (%s)", (os) => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", os));

  describe.each(KINDS)("$name", ({ club, path, signIn }) => {
    it("après une déconnexion", async () => {
      const calls = installNetwork();
      await mountSession(stateOf(club));
      await act(() => session().logout("club-a"));
      await settle();
      calls.length = 0;
      await act(async () => void (await signIn()));
      await settle();
      expect(puts(calls)).toEqual([path]);
      expect(push.requests).toBe(0);
    });

    it("après une session refusée (401), sans déconnexion", async () => {
      let refused = false;
      const calls = installNetwork((c) => (refused && c.method === "GET" && /\/(account|auth\/session)$/.test(c.path) ? { status: 401, code: "SESSION_INVALID" } : undefined));
      await mountSession(stateOf(club));
      refused = true;
      await act(() => session().refresh());
      await settle();
      expect(session().state.clubs).toEqual({});
      refused = false;
      calls.length = 0;
      await act(async () => void (await signIn()));
      await settle();
      expect(puts(calls)).toEqual([path]);
      expect(push.requests).toBe(0);
    });
  });
});

describe("autorisation", () => {
  it("Android : accordée, sans le drapeau « jeton déjà lu » : enregistré", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const calls = installNetwork();
    await mountSession(stateOf());
    await act(async () => void (await session().bootstrapFromToken("club-a", "jeton-personnel-fictif")));
    await settle();
    expect(puts(calls)).toEqual(["club-a/auth/session/push-token"]);
    expect(push.requests).toBe(0);
  });

  it("refusée : ni demande ni envoi", async () => {
    push.granted = false;
    const calls = installNetwork();
    await mountSession(stateOf());
    await act(async () => void (await session().bootstrapFromToken("club-a", "jeton-personnel-fictif")));
    await settle();
    expect(puts(calls)).toEqual([]);
    expect(push.requests).toBe(0);
  });
});
