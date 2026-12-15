import { fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { teamPollsApi } from "@/api/endpoints/teamPolls";
import { TeamPage } from "@/features/team/TeamPage";
import TeamPollsScreen from "@/app/(app)/c/[clubSlug]/equipes/[teamId]/sondages/index";
import { renderWithClient, summary } from "./test-utils";

let mockCanManage = false;
jest.mock("@expo/vector-icons", () => jest.requireActual("./test-utils").iconMock());
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ teamId: "t1" }) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", clubName: "Club", timezone: "Europe/Paris", people: [{ licencieId: "coach" }] }) }));
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ loading: false }) }));
jest.mock("@/features/planning/WeekPlanning", () => ({ WeekPlanning: () => null }));
jest.mock("@/features/team/useTeamOverview", () => ({
  useTeamOverview: () => ({ isPending: false, fetchStatus: "idle", error: null, refetch: jest.fn(), data: { as: "coach", data: { team: { name: "U15F" }, roster: [], canManage: mockCanManage, nextMatch: null, nextTraining: null } } }),
}));
jest.mock("@/api/endpoints/teamPolls", () => ({ teamPollsApi: { list: jest.fn() }, teamPollTokens: (ids: string[]) => ids.map((i) => `as:${i}`) }));

const list = jest.mocked(teamPollsApi.list);
beforeEach(() => {
  mockCanManage = false;
  list.mockReset();
  jest.mocked(router.push).mockReset();
});

describe("page d'équipe : sondages de l'équipe", () => {
  it("absente et jamais appelée si canManage est faux", async () => {
    await renderWithClient(<TeamPage teamId="t1" />);
    expect(screen.queryByText("Sondages de l'équipe")).toBeNull();
    expect(list).not.toHaveBeenCalled();
  });

  it("présente si canManage, avec « Nouveau »", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("a")] });
    await renderWithClient(<TeamPage teamId="t1" />);
    expect(await screen.findByText("Question a")).toBeTruthy();
    expect(screen.getByText("Sondages de l'équipe")).toBeTruthy();
    await fireEvent.press(screen.getByRole("link", { name: "Nouveau" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/equipes/t1/sondages/nouveau");
  });

  it("3 sondages au plus de cette équipe, « Tout voir » au-delà", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("a"), summary("b"), summary("x", { teams: [{ id: "t2", name: "U13" }] }), summary("c"), summary("d"), summary("e")] });
    await renderWithClient(<TeamPage teamId="t1" />);
    await screen.findByText("Question a");
    expect(screen.getAllByText(/^Question /).map((n) => n.props.children)).toEqual(["Question a", "Question b", "Question c"]);
    await fireEvent.press(screen.getByRole("link", { name: "Tout voir →" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/equipes/t1/sondages");
  });

  it("3 sondages exactement : pas de « Tout voir »", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("a"), summary("b"), summary("c")] });
    await renderWithClient(<TeamPage teamId="t1" />);
    await screen.findByText("Question c");
    expect(screen.queryByRole("link", { name: /Tout voir/ })).toBeNull();
  });

  it("ligne : question, badge, réponses, échéance", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("a"), summary("b", { open: false, status: "closed", closedAt: "2026-12-01T09:00:00Z", answered: 7 })] });
    await renderWithClient(<TeamPage teamId="t1" />);
    await screen.findByText("Question b");
    expect(screen.getByText("Ouvert")).toBeTruthy();
    expect(screen.getByText("Clos")).toBeTruthy();
    expect(screen.getByText("4/10 réponses")).toBeTruthy();
    expect(screen.getByText("7/10 réponses")).toBeTruthy();
    expect(screen.getByText(/^Jusqu'à /)).toBeTruthy();
    expect(screen.getByText(/^Clos /)).toBeTruthy();
  });
});

describe("liste complète", () => {
  it("canManage faux : rien n'est rendu ni appelé", async () => {
    await renderWithClient(<TeamPollsScreen />);
    expect(screen.getByText("Réservé aux coachs")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /sondage/i })).toBeNull();
    expect(list).not.toHaveBeenCalled();
  });

  it("vide : état vide avec « Créer un sondage »", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("x", { teams: [{ id: "t2", name: "U13" }] })] });
    await renderWithClient(<TeamPollsScreen />);
    expect(await screen.findByText("Aucun sondage pour l'instant")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Créer un sondage" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/equipes/t1/sondages/nouveau");
  });

  it("ligne de liste : titre, puis question ; sans titre, la question seule", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: [summary("a", { title: "Tournoi de Noël" }), summary("b")] });
    await renderWithClient(<TeamPollsScreen />);
    expect(await screen.findByText("Tournoi de Noël")).toBeTruthy();
    expect(screen.getByText("Question a")).toBeTruthy();
    expect(screen.getAllByText("Question b")).toHaveLength(1);
  });

  it("tous les sondages de l'équipe, au-delà de 3", async () => {
    mockCanManage = true;
    list.mockResolvedValue({ polls: ["a", "b", "c", "d"].map((i) => summary(i)) });
    await renderWithClient(<TeamPollsScreen />);
    await screen.findByText("Question d");
    expect(screen.getAllByText(/^Question /)).toHaveLength(4);
  });
});
