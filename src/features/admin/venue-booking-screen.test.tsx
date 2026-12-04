import { fireEvent, render, screen } from "@testing-library/react-native";
import AdminVenueBookingScreen from "@/app/(app)/c/[clubSlug]/admin/reservation-salle";

jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: { teams: [], matches: [] }, isPending: false, isError: false, refetch: jest.fn() }),
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/admin/AdminScreen", () => ({ AdminScreen: ({ children }: { children: (session: unknown) => unknown }) => children({}) }));
jest.mock("@/features/admin/venue-booking", () => ({
  ...jest.requireActual("@/features/admin/venue-booking"),
  buildBookingGrid: () => ({ monthLabel: "janvier 2027", matchCount: 1, mainVenue: null, teams: ["U15F"], days: [{ key: "2027-01-09", label: "Samedi 9", startsWeek: false, cells: { U15F: [{ matchId: "m1", time: "14:00", opponent: "Adversaire Démo", venue: null }] } }] }),
}));

describe("Réservation salle : comportement", () => {
  it("affiche l'heure de chaque équipe et change de portée au toucher", async () => {
    await render(<AdminVenueBookingScreen />);
    expect(screen.getByText("14:00")).toBeTruthy();
    expect(screen.getByText("U15F")).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Tous les matchs" }));
    expect(screen.getByRole("tab", { name: "Tous les matchs", selected: true })).toBeTruthy();
  });
});
