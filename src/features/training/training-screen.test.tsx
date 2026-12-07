import { render, screen } from "@testing-library/react-native";
import TrainingScreen from "@/app/(app)/c/[clubSlug]/entrainements/[trainingId]";

const VENUE = "GYMNASE DEMO";
let mockAddress: string | null = null;
let mockLabel: string | null = VENUE;
let mockCoach = true;

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ trainingId: "tr1" }) }));
jest.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/home/ActionCards", () => ({ ActionItem: () => null }));
jest.mock("@/features/home/useActionCenter", () => ({
  useActionCenter: () => ({ query: { data: { actions: [], upcoming: [{ kind: "TRAINING", id: "tr1", title: "Séance", location: mockLabel, locationAddress: mockAddress }] }, isPending: false } }),
  useAnswer: () => ({ answer: jest.fn(), pending: false, error: null }),
}));
jest.mock("@/features/training/useCoachTraining", () => ({
  useCoachTraining: () => ({
    isPending: false,
    data: mockCoach
      ? { as: "lic", data: { roster: [], training: { id: "tr1", team: { id: "t1", name: "U15F" }, startsAt: "2026-12-09T17:00:00Z", endsAt: "2026-12-09T18:30:00Z", location: { label: mockLabel, address: mockAddress }, attendance: null, counts: null, canManage: false, status: "scheduled", isModified: false } } }
      : undefined,
  }),
}));

const pins = () => screen.queryAllByTestId("icon-location-outline", { includeHiddenElements: true });

beforeEach(() => {
  mockAddress = null;
  mockLabel = VENUE;
});

describe.each([
  ["coach", true],
  ["famille", false],
])("Fiche séance (%s) : une épingle par lieu", (_, coach) => {
  beforeEach(() => {
    mockCoach = coach;
  });

  it("avec adresse : lieu cliquable", async () => {
    mockAddress = "1 rue X";
    await render(<TrainingScreen />);
    expect(screen.getByRole("link", { name: `Itinéraire vers ${VENUE}` })).toBeTruthy();
    expect(pins()).toHaveLength(1);
  });

  it("sans adresse : texte et épingle, sans lien", async () => {
    await render(<TrainingScreen />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(VENUE)).toBeTruthy();
    expect(pins()).toHaveLength(1);
  });

  it("sans libellé ni adresse : aucune épingle", async () => {
    mockLabel = null;
    await render(<TrainingScreen />);
    expect(pins()).toHaveLength(0);
  });
});
