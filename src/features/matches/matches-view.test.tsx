import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { MatchesView } from "./MatchesView";

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "season-matches": { teams: [{ id: "t1", name: "U15F", active: true }], matches: [] } }),
}));
jest.mock("./useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));

describe("MatchesView : filtres", () => {
  it("affiche les filtres comme des boutons et suit la sélection", async () => {
    await render(<MatchesView />);
    expect(screen.getByRole("button", { name: "Journée", selected: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Toutes les équipes", selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Passés" }));
    expect(screen.getByRole("button", { name: "Passés", selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "U15F" }));
    expect(screen.getByRole("button", { name: "U15F", selected: true })).toBeTruthy();
  });
});

describe("MatchesView : hauteur des pastilles (US-02)", () => {
  it("a une hauteur minimale de 36, sans hauteur fixe", async () => {
    await render(<MatchesView />);
    for (const element of ["Journée", "Domicile", "U15F"].map((name) => screen.getByRole("button", { name }))) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(36);
      expect(style.height).toBeUndefined();
    }
  });
});
