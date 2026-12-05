import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import TablesScreen from "@/app/(app)/c/[clubSlug]/tables/index";
import { router } from "expo-router";

const mockList = { me: { id: "me" }, matches: [{ match: { id: "m1", teamName: "U15F", opponentName: "Adversaire Démo", matchDatetime: "2027-01-09T13:00:00Z", venueLabel: "Gymnase Démo" }, hasConflict: false, refereeNotNeeded: false, assignments: {} }] };

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { tables: mockList }),
  useMutation: () => ({ mutate: jest.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }), useSession: () => ({ person: { licencieId: "me", firstName: "Camille" } }) }));
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ roles: { actorFor: () => null } }) }));
jest.mock("@/features/home/ClubHeader", () => ({ ClubHeader: () => null }));
jest.mock("@/features/tables/TableSuggestionsSheet", () => ({ TableSuggestionsSheet: () => null }));

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }) }));
beforeEach(() => {
  mockFontScale = 1;
});

describe("Tables de marque : comportement", () => {
  it("affiche l'heure du match et ouvre le classement au toucher", async () => {
    await render(<TablesScreen />);
    expect(screen.getByText("14:00")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Classement des tables" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/tables/classement");
  });
});

describe("Tables de marque : case de l'heure (US-04)", () => {
  it.each([
    [1, 64],
    [1.6, 64 * 1.6],
  ])("échelle %p : largeur %p", async (fontScale, width) => {
    mockFontScale = fontScale;
    await render(<TablesScreen />);
    expect(StyleSheet.flatten(screen.getByText("14:00").parent!.props.style).width).toBeCloseTo(width);
  });
});
