import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import TableLeaderboardScreen from "@/app/(app)/c/[clubSlug]/tables/classement";

const entry = (rank: number, id: string) => ({ rank, done: 20 - rank, upcoming: 0, byRole: [], licencie: { id, firstName: "Personne", lastName: id, photoUrl: null } });
const mockBoard = { entries: [entry(1, "A"), entry(2, "B"), entry(3, "C"), entry(4, "D")], totalDone: 70 };

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "table-leaderboard": mockBoard }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@/features/matches/useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));

describe("Classement des tables : comportement", () => {
  it("affiche le rang au-delà du podium et ouvre la fiche au toucher", async () => {
    await render(<TableLeaderboardScreen />);
    expect(screen.getByText("4")).toBeTruthy();
    await fireEvent.press(screen.getByText("Personne D"));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/joueurs/D");
  });
});
