import { render, screen } from "@testing-library/react-native";
import { TeamPage } from "./TeamPage";

const VENUE = "GYMNASE DEMO";
let mockAddress: string | null = null;
let mockLabel: string | null = VENUE;

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ loading: false }) }));
jest.mock("@/features/planning/WeekPlanning", () => ({ WeekPlanning: () => null }));
jest.mock("./useTeamOverview", () => ({
  useTeamOverview: () => ({
    data: {
      data: {
        team: { name: "U15F" },
        roster: [],
        canManage: false,
        nextMatch: { id: "m1", opponent: "Adversaire Démo", isHome: true, startsAt: "2026-12-12T14:00:00Z", venueName: mockLabel, venueAddress: mockAddress, convocation: null },
        nextTraining: { startsAt: "2026-12-09T17:00:00Z", endsAt: "2026-12-09T18:30:00Z", location: { label: mockLabel, address: mockAddress }, counts: null },
      },
    },
  }),
}));

const pins = () => screen.queryAllByTestId("icon-location-outline", { includeHiddenElements: true });

beforeEach(() => {
  mockAddress = null;
  mockLabel = VENUE;
});

describe("Page équipe : une épingle par lieu", () => {
  it("avec adresse : prochain match et prochain entraînement cliquables", async () => {
    mockAddress = "1 rue X";
    await render(<TeamPage teamId="t1" />);
    expect(screen.getAllByRole("link", { name: `Itinéraire vers ${VENUE}` })).toHaveLength(2);
    expect(pins()).toHaveLength(2);
  });

  it("sans adresse : texte et épingle, sans lien d'itinéraire", async () => {
    await render(<TeamPage teamId="t1" />);
    expect(screen.queryByRole("link", { name: /Itinéraire/ })).toBeNull();
    expect(screen.getAllByText(VENUE)).toHaveLength(2);
    expect(pins()).toHaveLength(2);
  });

  it("sans libellé ni adresse : aucune épingle", async () => {
    mockLabel = null;
    await render(<TeamPage teamId="t1" />);
    expect(pins()).toHaveLength(0);
  });
});
