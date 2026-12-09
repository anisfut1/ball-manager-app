import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ApiError } from "@/api/errors";
import { clubSpaceApi } from "@/api/endpoints/clubSpace";
import { createQueryClient } from "@/api/queryClient";
import { initials } from "@/components/ui";
import TableLeaderboardScreen from "@/app/(app)/c/[clubSlug]/tables/classement";
import PlayerScreen from "@/app/(app)/c/[clubSlug]/joueurs/[licencieId]";

let mockHasProof = true;
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ licencieId: "lic-1" }) }));
jest.mock("@/auth/useHasProof", () => ({ useHasProof: () => mockHasProof }));
jest.mock("@/features/matches/useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-a", name: "Club A", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));
jest.mock("@/api/endpoints/clubSpace", () => ({ clubSpaceApi: { tableLeaderboard: jest.fn(), player: jest.fn() } }));

const api = clubSpaceApi as unknown as { tableLeaderboard: jest.Mock; player: jest.Mock };
const entry = (rank: number, firstName: string, lastName: string) => ({ rank, done: 3, upcoming: 0, byRole: [], licencie: { id: `lic-${rank}`, firstName, lastName, photoUrl: null } });

const wrap = (ui: React.ReactElement, client: QueryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockHasProof = true;
});

describe("classement des tables", () => {
  const board = { totalDone: 12, entries: [entry(1, "Lina", "M."), entry(2, "Paul", "Test"), entry(3, "Eva", "Demo"), entry(4, "Jean", "Fictif")] };

  it("avec preuve : une ligne ouvre la fiche", async () => {
    api.tableLeaderboard.mockResolvedValue(board);
    await wrap(<TableLeaderboardScreen />);
    fireEvent.press(await screen.findByText("Jean Fictif"));
    expect(router.push).toHaveBeenCalledWith("/c/club-a/joueurs/lic-4");
  });

  it("sans preuve : lignes et podium non cliquables", async () => {
    mockHasProof = false;
    api.tableLeaderboard.mockResolvedValue(board);
    await wrap(<TableLeaderboardScreen />);
    fireEvent.press(await screen.findByText("Jean Fictif"));
    fireEvent.press(screen.getByLabelText(/^1, Lina M\./));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("fiche joueur", () => {
  it("404 : « Fiche non disponible », sans « Réessayer », un seul appel", async () => {
    api.player.mockRejectedValue(new ApiError("not_found", "introuvable", 404));
    await wrap(<PlayerScreen />, createQueryClient());
    expect(await screen.findByText("Fiche non disponible")).toBeTruthy();
    expect(screen.getByText("Cette fiche n'est pas accessible.")).toBeTruthy();
    expect(screen.queryByText("Réessayer")).toBeNull();
    expect(api.player).toHaveBeenCalledTimes(1);
  });

  it("erreur réseau : comportement actuel (ErrorState + Réessayer)", async () => {
    api.player.mockRejectedValue(new ApiError("offline", "Pas de connexion", 0));
    await wrap(<PlayerScreen />);
    await waitFor(() => expect(screen.getByText("Impossible de charger")).toBeTruthy());
    expect(screen.getByText("Réessayer")).toBeTruthy();
    expect(screen.queryByText("Fiche non disponible")).toBeNull();
  });
});

describe("avatar", () => {
  it("« Lina M. » → « LM », jamais « M.. »", () => {
    expect(initials("Lina", "M.")).toBe("LM");
    expect(initials("Lina", ".")).not.toContain(".");
  });
});
