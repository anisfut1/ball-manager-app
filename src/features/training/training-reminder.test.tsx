import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import TrainingScreen from "@/app/(app)/c/[clubSlug]/entrainements/[trainingId]";
import { teamLifeApi } from "@/api/endpoints/teamLife";
import { REMIND_HELP } from "@/features/reminders/reminder-model";
import { renderWithClient, reminders } from "@/features/reminders/test-fixtures";

type Over = { canManage?: boolean; status?: string; attendance?: unknown; withReminders?: boolean };
let mockOver: Over = {};
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ trainingId: "tr1" }) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/home/ActionCards", () => ({ ActionItem: () => null }));
jest.mock("@/features/home/useActionCenter", () => ({
  useActionCenter: () => ({ query: { data: { actions: [], upcoming: [] }, isPending: false, refetch: jest.fn() } }),
  useAnswer: () => ({ answer: jest.fn(), pending: false, error: null }),
}));
jest.mock("@/api/endpoints/teamLife", () => ({ teamLifeApi: { remindTraining: jest.fn() } }));
jest.mock("@/features/training/useCoachTraining", () => ({
  useCoachTraining: () => {
    const { reminders, entry } = jest.requireActual("@/features/reminders/test-fixtures");
    const o = { canManage: true, status: "scheduled", attendance: null, withReminders: true, ...mockOver };
    return {
      isPending: false,
      isRefetching: false,
      refetch: jest.fn(),
      data: {
        as: "coach",
        data: {
          roster: [],
          ...(o.withReminders ? { reminders: reminders({ history: [entry("h1", "Pensez-y")] }) } : {}),
          training: { id: "tr1", team: { id: "t1", name: "U15F" }, startsAt: "2099-12-09T17:00:00Z", endsAt: "2099-12-09T18:30:00Z", location: { label: null, address: null }, attendance: o.attendance, counts: { present: 4, absent: 1, uncertain: 0, noResponse: 5 }, canManage: o.canManage, status: o.status, isModified: false },
        },
      },
    };
  },
}));

const remind = jest.mocked(teamLifeApi.remindTraining);
beforeEach(() => {
  mockOver = {};
  remind.mockReset();
});
const opener = () => screen.queryByRole("button", { name: "Relancer les sans réponse" });

describe("séance : relance des sans réponse", () => {
  it("visible pour un coach sur une séance à venir, avec l'historique ; rien n'est envoyé au rendu", async () => {
    await renderWithClient(<TrainingScreen />);
    expect(opener()).toBeTruthy();
    expect(screen.getByText("Pensez-y")).toBeTruthy();
    expect(remind).not.toHaveBeenCalled();
  });

  it.each([
    ["annulée", { status: "cancelled" }],
    ["commencée", { attendance: [] }],
    ["sans canManage", { canManage: false }],
    ["sans reminders dans la réponse", { withReminders: false }],
  ] as const)("absent : séance %s", async (_n, over) => {
    mockOver = over;
    await renderWithClient(<TrainingScreen />);
    expect(opener()).toBeNull();
    expect(screen.queryByText("Relances : 1/3")).toBeNull();
  });

  it("l'envoi appelle remindTraining avec le message ; texte d'aide (sentinelle b)", async () => {
    remind.mockResolvedValue({ reminded: 5, reminders: reminders() });
    await renderWithClient(<TrainingScreen />);
    await fireEvent.press(opener()!);
    expect(await screen.findByText("5 sans réponse", { exact: true, includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(REMIND_HELP)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Message (facultatif)"), "Répondez svp");
    await fireEvent.press(screen.getByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(remind).toHaveBeenCalledWith("club-demo", "coach", "tr1", "Répondez svp"));
  });
});
