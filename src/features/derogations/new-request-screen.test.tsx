import { fireEvent, render, screen } from "@testing-library/react-native";
import NewDerogationScreen from "@/app/(app)/c/[clubSlug]/derogations/nouvelle";

const mockContext = {
  canCreate: true,
  coordinatorsConfigured: true,
  requesterDisplayName: "Camille Démo",
  requesterNameSource: "PROFILE",
  timezone: "Europe/Paris",
  venues: [],
  eligibleMatches: [{ id: "m1", teamName: "U15F", categoryLabel: null, opponentName: "Adversaire Démo", matchDatetime: "2027-01-09T13:00:00Z", isHome: true, venueName: null, activeRequestId: null }],
};

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "derogation-context": mockContext }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({}) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/derogations/useDerogationActor", () => ({ useDerogationActor: () => ({ as: "lic", loading: false }) }));

describe("Nouvelle demande de dérogation : comportement", () => {
  it("propose les matchs et passe à l'étape « Date » au toucher", async () => {
    await render(<NewDerogationScreen />);
    expect(screen.getByText("Quel match veux-tu déplacer ?")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /Adversaire Démo/ }));
    expect(screen.getByText("Quelle date ?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retour" })).toBeTruthy();
  });
});

describe("Nouvelle demande de dérogation : clavier (US-03)", () => {
  it("ajuste le défilement de l'assistant au clavier", async () => {
    await render(<NewDerogationScreen />);
    let node = screen.getByText("Quel match veux-tu déplacer ?").parent;
    while (node && node.type !== "RCTScrollView") node = node.parent;
    expect(node?.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });
});
