import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Keyboard, View, type EmitterSubscription } from "react-native";
import NewDerogationScreen from "@/app/(app)/c/[clubSlug]/derogations/nouvelle";
import ScrollViewProbe from "@/test-support/scrollView";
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

jest.mock("react-native/Libraries/Components/ScrollView/ScrollView", () => jest.requireActual("@/test-support/scrollView"));
jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "derogation-context": mockContext, "derogation-availability": mockAvailability }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({}) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/derogations/useDerogationActor", () => ({ useDerogationActor: () => ({ as: "lic", loading: false }) }));

type MeasureLayout = (relativeTo: unknown, onSuccess: (x: number, y: number, width: number, height: number) => void) => void;
const LABEL = "Message au coordinateur (facultatif)";

/** Écouteurs « clavier affiché » actifs : ajoutés et pas encore retirés. */
let listeners: (() => void)[] = [];

beforeEach(() => {
  listeners = [];
  ScrollViewProbe.scrollTo.mockClear();
  jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
    const callback = () => (listener as () => void)();
    if (event === "keyboardDidShow") listeners.push(callback);
    return { remove: () => (listeners = listeners.filter((l) => l !== callback)) } as unknown as EmitterSubscription;
  });
});
afterEach(() => jest.restoreAllMocks());

/** Va jusqu'au résumé, avec un champ à 500 dans le contenu, haut de 150, et une zone visible de 300. */
async function openSummary() {
  jest.spyOn(View.prototype as unknown as { measureLayout: MeasureLayout }, "measureLayout").mockImplementation((_relativeTo, onSuccess) => onSuccess(0, 500, 343, 150));
  const day = upcomingWeekendDays(new Date(), "Europe/Paris", 6)[0]!;
  const view = await render(<NewDerogationScreen />);
  await fireEvent.press(screen.getByRole("button", { name: /Adversaire Démo/ }));
  await fireEvent.press(screen.getByRole("button", { name: day.label }));
  await fireEvent.press(screen.getByRole("button", { name: "Voir les créneaux" }));
  await fireEvent.press(screen.getByRole("button", { name: "14:00" }));
  await fireEvent.press(screen.getByRole("button", { name: "Continuer avec 14:00" }));
  await fireEvent(screen.getByTestId("scroll-view"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 300 } } });
  ScrollViewProbe.scrollTo.mockClear();
  return view;
}

const showKeyboard = () => act(() => listeners.forEach((listener) => listener()));

describe("Nouvelle demande : le champ message reste au-dessus du clavier (US-03)", () => {
  it("focus puis clavier affiché : amène le champ entier au-dessus du pied, avec une marge", async () => {
    await openSummary();
    await fireEvent(screen.getByLabelText(LABEL), "focus");
    await showKeyboard();
    expect(ScrollViewProbe.scrollTo).toHaveBeenCalledTimes(1);
    // Bas du champ (500 + 150) + marge de 12 − zone visible de 300.
    expect(ScrollViewProbe.scrollTo).toHaveBeenCalledWith({ y: 362, animated: true });
  });

  it("champ plus haut que la zone visible : garde son début", async () => {
    await openSummary();
    await fireEvent(screen.getByTestId("scroll-view"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 100 } } });
    await fireEvent(screen.getByLabelText(LABEL), "focus");
    await showKeyboard();
    expect(ScrollViewProbe.scrollTo).toHaveBeenCalledWith({ y: 488, animated: true });
  });

  it("clavier déjà affiché au moment du focus : défile sans attendre", async () => {
    await openSummary();
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    await fireEvent(screen.getByLabelText(LABEL), "focus");
    expect(ScrollViewProbe.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("sans focus du champ : aucun écouteur, aucun défilement", async () => {
    await openSummary();
    await showKeyboard();
    expect(listeners).toHaveLength(0);
    expect(ScrollViewProbe.scrollTo).not.toHaveBeenCalled();
  });

  it("retire l'écouteur au blur", async () => {
    await openSummary();
    await fireEvent(screen.getByLabelText(LABEL), "focus");
    expect(listeners).toHaveLength(1);
    await fireEvent(screen.getByLabelText(LABEL), "blur");
    expect(listeners).toHaveLength(0);
  });

  it("retire l'écouteur au démontage", async () => {
    const view = await openSummary();
    await fireEvent(screen.getByLabelText(LABEL), "focus");
    expect(listeners).toHaveLength(1);
    await view.unmount();
    expect(listeners).toHaveLength(0);
  });
});
