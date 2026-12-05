import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import NewDerogationScreen from "@/app/(app)/c/[clubSlug]/derogations/nouvelle";
import { colors } from "@/design";
import { upcomingWeekendDays } from "./labels";

const mockContext = {
  canCreate: true,
  coordinatorsConfigured: true,
  requesterDisplayName: "Camille Démo",
  requesterNameSource: "PROFILE",
  timezone: "Europe/Paris",
  venues: [],
  eligibleMatches: [{ id: "m1", teamName: "U15F", categoryLabel: null, opponentName: "Adversaire Démo", matchDatetime: "2027-01-09T13:00:00Z", isHome: false, venueName: null, activeRequestId: null }],
};
const mockAvailability = {
  matchType: "AWAY",
  rules: { earliestStart: null, latestStart: null, gridStart: "09:00", gridEnd: "18:00", durationMinutes: 120, slotStepMinutes: 60 },
  venues: [],
  awayCandidateStartTimes: [{ localStart: "14:00", localEnd: "16:00", startAt: "2027-01-09T13:00:00Z", endAt: "2027-01-09T15:00:00Z", available: true, conflicts: [], warnings: [] }],
};

jest.mock("react-native/Libraries/Components/Keyboard/KeyboardAvoidingView", () => jest.requireActual("@/test-support/keyboardAvoidingView"));
jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "derogation-context": mockContext, "derogation-availability": mockAvailability }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({}) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/derogations/useDerogationActor", () => ({ useDerogationActor: () => ({ as: "lic", loading: false }) }));

describe("Nouvelle demande de dérogation : bouton d'envoi et clavier (US-03)", () => {
  it("rend l'assistant et son pied dans le conteneur qui évite le clavier", async () => {
    const day = upcomingWeekendDays(new Date(), "Europe/Paris", 6)[0]!;
    await render(<NewDerogationScreen />);
    await fireEvent.press(screen.getByRole("button", { name: /Adversaire Démo/ }));
    await fireEvent.press(screen.getByRole("button", { name: day.label }));
    await fireEvent.press(screen.getByRole("button", { name: "Voir les créneaux" }));
    await fireEvent.press(screen.getByRole("button", { name: "14:00" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuer avec 14:00" }));

    const root = screen.getByTestId("keyboard-avoiding-view");
    expect(root.props.behavior).toBe("padding");
    expect(StyleSheet.flatten(root.props.style)).toEqual({ flex: 1, backgroundColor: colors.background });
    expect(within(root).getByText("Message au coordinateur (facultatif)")).toBeTruthy();
    expect(within(root).getByRole("button", { name: "Retour" })).toBeTruthy();
    expect(within(root).getByRole("button", { name: "Envoyer la demande" })).toBeTruthy();
  });
});
