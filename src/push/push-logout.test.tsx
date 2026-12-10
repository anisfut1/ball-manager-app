import { Platform } from "react-native";
import { act, waitFor } from "@testing-library/react-native";
import { accountClub, installNetwork, linkClub, mountSession, session, settle, stateOf, type NetworkCall, type Reply } from "@/test-support/session";
import { push } from "@/test-support/notifications";
import { setApiClientForTests } from "@/api/client";
import { secureStorage } from "@/auth/secure-storage";
import type { ClubSession } from "@/auth/session-model";
import { allowPush, blockPush, detachPush, registerToken, registeredToken, resetAutoPromptForTests, resetRegistrationCacheForTests } from "./registration";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock("expo-notifications", () => jest.requireActual("@/test-support/notifications").notificationsMock);
jest.mock("./apns-environment", () => ({ currentApnsEnvironment: async () => "production" }));

const isPut = (c: NetworkCall) => c.method === "PUT" && c.path.endsWith("push-token");
const putsFor = (calls: NetworkCall[], slug: string) => calls.filter((c) => isPut(c) && c.path.includes(`/${slug}/`));

beforeEach(async () => {
  push.reset();
  resetRegistrationCacheForTests();
  resetAutoPromptForTests();
  await secureStorage.remove("bm.revocations.v1");
});
afterEach(() => {
  setApiClientForTests(null);
  jest.restoreAllMocks();
});

describe.each(["ios", "android"] as const)("écouteur de jeton pendant la déconnexion (%s)", (os) => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", os));

  it.each([
    ["compte", accountClub("club-a")],
    ["lien personnel", linkClub("club-a")],
  ])("%s : la lecture et la rotation du jeton n'enregistrent rien pour le club quitté", async (_name, leaving: ClubSession) => {
    let register: Reply = "offline";
    const calls = installNetwork((c) => (isPut(c) ? register : undefined));
    await mountSession(stateOf(leaving, linkClub("club-b")));
    register = undefined;
    calls.length = 0;
    await act(() => session().logout("club-a"));
    await settle();
    await act(async () => push.rotate("jeton-fictif-2"));
    await settle();
    expect(putsFor(calls, "club-a")).toEqual([]);
    expect(putsFor(calls, "club-b").map((c) => c.body?.token)).toContain("jeton-fictif-2");
  });
});

describe("blocage d'un club quitté", () => {
  const account = accountClub("club-a");

  it("rien n'est envoyé tant que le club n'est pas reconnecté", async () => {
    const calls = installNetwork();
    blockPush("club-a");
    await registerToken([account], "jeton-fictif-1");
    expect(calls).toEqual([]);
    allowPush("club-a");
    await registerToken([account], "jeton-fictif-1");
    expect(putsFor(calls, "club-a")).toHaveLength(1);
  });

  it("un envoi parti avant la déconnexion ne marque pas la nouvelle session comme enregistrée", async () => {
    let release!: () => void;
    const gate = new Promise<Reply>((resolve) => (release = () => resolve(undefined)));
    const calls = installNetwork(() => gate);
    const sending = registerToken([account], "jeton-fictif-1");
    await waitFor(() => expect(calls).toHaveLength(1));
    blockPush("club-a");
    allowPush("club-a");
    release();
    await sending;
    expect(registeredToken("club-a")).toBeNull();
  });

  it("reconnecté avant la fin du retrait : le jeton de la nouvelle session n'est pas retiré", async () => {
    const calls = installNetwork();
    blockPush("club-a");
    const detaching = detachPush(account);
    allowPush("club-a");
    await detaching;
    expect(calls).toEqual([]);
  });
});

describe("retrait encore en cours à la reconnexion", () => {
  it.each([
    ["compte", accountClub("club-a")],
    ["lien personnel", linkClub("club-a")],
  ])("%s : son 401 tardif ne déconnecte pas la nouvelle session", async (_name, leaving: ClubSession) => {
    let release!: () => void;
    const gate = new Promise<Reply>((resolve) => (release = () => resolve({ status: 401, code: "SESSION_REQUIRED" })));
    const calls = installNetwork((c) => (c.path.endsWith("push-token/remove") || (c.method === "DELETE" && c.path.endsWith("push-token")) ? gate : undefined));
    await mountSession(stateOf(leaving));
    await act(() => session().logout("club-a"));
    await settle();
    expect(calls.some((c) => c.path.includes("push-token") && c.method !== "PUT")).toBe(true);
    await act(() => session().bootstrapFromToken("club-a", "jeton-personnel-fictif"));
    await act(async () => release());
    await settle();
    expect(Object.keys(session().state.clubs)).toEqual(["club-a"]);
  });
});
