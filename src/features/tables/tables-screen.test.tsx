import { fireEvent, render, screen } from "@testing-library/react-native";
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

describe("Tables de marque : comportement", () => {
  it("affiche l'heure du match et ouvre le classement au toucher", async () => {
    await render(<TablesScreen />);
    expect(screen.getByText("14:00")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Classement des tables" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/tables/classement");
  });
});
