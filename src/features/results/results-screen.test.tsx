import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import ResultsScreen from "@/app/(app)/(tabs)/resultats";

const POOL = { poolId: "p1", teamName: "U15F", categoryLabel: null, competitionName: null, poolName: "Poule A", updatedAt: null, rows: [] };

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { results: { matches: [], standings: [POOL] } }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/features/matches/useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));
jest.mock("@/features/home/ClubHeader", () => ({ ClubHeader: () => null }));
jest.mock("@/features/matches/MatchCard", () => ({ MatchCard: () => null }));
jest.mock("@/features/results/SeasonBoard", () => ({ SeasonBoard: () => null, FormStrip: () => null }));
jest.mock("@/features/results/StandingsTable", () => ({ StandingsTable: () => null }));

describe("Résultats : filtres par équipe", () => {
  it("affiche « Toutes » et chaque équipe, et suit la sélection", async () => {
    await render(<ResultsScreen />);
    expect(screen.getByRole("button", { name: "Toutes", selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "U15F" }));
    expect(screen.getByRole("button", { name: "U15F", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Toutes", selected: false })).toBeTruthy();
  });
});

describe("Résultats : hauteur des pastilles (US-02)", () => {
  it("a une hauteur minimale de 36, sans hauteur fixe", async () => {
    await render(<ResultsScreen />);
    for (const element of ["Toutes", "U15F"].map((name) => screen.getByRole("button", { name }))) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(36);
      expect(style.height).toBeUndefined();
    }
  });
});
