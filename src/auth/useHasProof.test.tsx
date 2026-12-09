import { renderHook } from "@testing-library/react-native";
import { credentialHeaders, setCredentialSource } from "@/api/credentials";
import type { SessionState } from "./session-model";
import { useHasProof } from "./useHasProof";

let mockState: SessionState;
jest.mock("./SessionProvider", () => ({ useSession: () => ({ state: mockState }) }));

const session = (slug: string) => ({ clubSlug: slug, clubName: slug, accentColor: null, timezone: "Europe/Paris", secret: "bmd_test", people: [], activeLicencieId: null });

afterEach(() => setCredentialSource(null));

describe("useHasProof : même source que secretFor", () => {
  it.each(["club-a", "club-b", "club-c"])("%s : vrai exactement quand l'appel porte un Authorization", async (slug) => {
    mockState = { v: 1, active: "club-a", clubs: { "club-a": session("club-a"), "club-b": session("club-b") } } as unknown as SessionState;
    setCredentialSource({ secretFor: (s) => mockState.clubs[s]?.secret ?? null, onSessionInvalid: () => undefined });
    const { result } = await renderHook(() => useHasProof(slug));
    expect(result.current).toBe("Authorization" in credentialHeaders(slug));
    expect(result.current).toBe(slug !== "club-c");
  });
});
