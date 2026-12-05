import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import MatchScreen from "@/app/(app)/c/[clubSlug]/matchs/[matchId]/index";

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { match: { isHome: true, teamName: "U15F", opponentName: "Adversaire Démo", opponentLogoUrl: null } }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ matchId: "m1" }) }));
jest.mock("@/club/CurrentClubProvider", () => ({ useCurrentClubState: () => ({ session: null }) }));
jest.mock("@/features/matches/useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));
jest.mock("@/features/home/ActionCards", () => ({ ActionItem: () => null }));
jest.mock("@/features/home/useActionCenter", () => ({}));
jest.mock("@/features/derogations/MatchBlocks", () => ({}));
jest.mock("@/features/match/CoachMatchPanel", () => ({}));
jest.mock("@/features/match/useCoachMatch", () => ({}));
jest.mock("@/features/matches/detail/Scoreboard", () => ({ Scoreboard: () => null }));
jest.mock("@/features/matches/detail/Panels", () => ({ InformationsPanel: () => null, CompositionPanel: () => null, StatsPanel: () => null, OfficialsPanel: () => null, EmarquePanel: () => null }));

describe("Fiche match : onglets", () => {
  it("affiche les cinq onglets et suit la sélection", async () => {
    await render(<MatchScreen />);
    // Le nom accessible d'un onglet commence par le glyphe de son icône : on cherche le libellé dedans.
    expect(screen.getByRole("tab", { name: /Informations/, selected: true })).toBeTruthy();
    for (const name of [/Composition/, /Statistiques/, /Officiels/, /e-Marque/]) expect(screen.getByRole("tab", { name, selected: false })).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: /Officiels/ }));
    expect(screen.getByRole("tab", { name: /Officiels/, selected: true })).toBeTruthy();
  });
});

describe("Fiche match : hauteur des onglets (US-02)", () => {
  it("a une hauteur minimale de 40, sans hauteur fixe", async () => {
    await render(<MatchScreen />);
    for (const element of screen.getAllByRole("tab")) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(40);
      expect(style.height).toBeUndefined();
    }
  });
});
