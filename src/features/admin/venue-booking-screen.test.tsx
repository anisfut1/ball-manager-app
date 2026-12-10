import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, StyleSheet } from "react-native";
import AdminVenueBookingScreen from "@/app/(app)/c/[clubSlug]/admin/reservation-salle";

jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: { teams: [], matches: [] }, isPending: false, isError: false, refetch: jest.fn() }),
}));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/admin/AdminScreen", () => ({ AdminScreen: ({ children }: { children: (session: unknown) => unknown }) => children({}) }));
jest.mock("@/features/admin/venue-booking", () => ({
  ...jest.requireActual("@/features/admin/venue-booking"),
  buildBookingGrid: () => ({ monthLabel: "janvier 2027", matchCount: 1, mainVenue: null, teams: ["U15F"], days: [{ key: "2027-01-09", label: "Samedi 9", startsWeek: false, cells: { U15F: [{ matchId: "m1", time: "14:00", opponent: "Adversaire Démo", venue: null }] } }] }),
}));

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }) }));
beforeEach(() => {
  mockFontScale = 1;
});

describe("Réservation salle : comportement", () => {
  it("affiche l'heure de chaque équipe et change de portée au toucher", async () => {
    await render(<AdminVenueBookingScreen />);
    expect(screen.getByText("14:00")).toBeTruthy();
    expect(screen.getByText("U15F")).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Tous les matchs" }));
    expect(screen.getByRole("tab", { name: "Tous les matchs", selected: true })).toBeTruthy();
  });

  it("PDF : ouvert dans Safari (pas un navigateur dans l'app), impression lancée", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(<AdminVenueBookingScreen />);
    await fireEvent.press(screen.getByText("Exporter en PDF"));
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/\/c\/club-demo\/matchs\/reservation-salle\?mois=\d{4}-\d{2}&pdf=1$/));
  });
});

describe("Réservation salle : colonne de l'heure (US-04)", () => {
  it.each([
    [1, 56],
    [1.6, 56 * 1.6],
  ])("échelle %p : largeur %p", async (fontScale, width) => {
    mockFontScale = fontScale;
    await render(<AdminVenueBookingScreen />);
    expect(StyleSheet.flatten(screen.getByText("14:00").props.style).width).toBeCloseTo(width);
  });
});
