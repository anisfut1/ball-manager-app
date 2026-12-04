import { render, screen } from "@testing-library/react-native";
import PlayerScreen from "@/app/(app)/c/[clubSlug]/joueurs/[licencieId]";

const mockPlayer = {
  player: { firstName: "Camille", lastName: "Démo", photoUrl: null, categoryLabel: null },
  teams: [
    { id: "t1", name: "U15F", relation: "PLAYER" },
    { id: "t2", name: "U13M", relation: "COACH" },
  ],
  season: { matchesPlayed: 0, wins: 0, losses: 0, matchesWithStats: 0, totalPoints: 0, pointsPerMatch: null, bestPoints: null, bestPointsMatchId: null },
  nextMatch: null,
  recentMatches: [],
  tables: { done: 0, byRole: [], upcoming: 0 },
};

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { player: mockPlayer }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ licencieId: "lic" }) }));
jest.mock("@/features/matches/useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));

describe("Fiche joueur : en-tête", () => {
  it("affiche les équipes du joueur et du coach", async () => {
    await render(<PlayerScreen />);
    expect(screen.getByText("U15F")).toBeTruthy();
    expect(screen.getByText("Coach U13M")).toBeTruthy();
  });
});
