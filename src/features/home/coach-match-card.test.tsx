import { fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { teamLifeApi } from "@/api/endpoints/teamLife";
import { renderWithClient } from "@/features/reminders/test-fixtures";
import { ActionItem } from "./ActionCards";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("@/api/endpoints/teamLife", () => ({ teamLifeApi: { remind: jest.fn(), openAvailability: jest.fn() } }));

const action = (stage: string) =>
  ({
    type: "COACH_MATCH", coachLicencieId: "coach", stage, matchChanged: false, laundryAssigned: true, tables: null,
    match: { id: "m1", team: { id: "t1", name: "U15F" }, opponent: "Adversaire", isHome: true, startsAt: "2099-12-12T14:00:00Z" },
    availabilityCounts: { available: 5, unavailable: 0, uncertain: 0, noResponse: 2 },
    convocationCounts: { convoked: 8, confirmed: 5, declined: 1, pending: 2 },
  }) as never;

beforeEach(() => {
  jest.mocked(router.push).mockReset();
  jest.mocked(teamLifeApi.remind).mockReset();
  jest.mocked(teamLifeApi.openAvailability).mockReset();
});

describe("accueil : carte coach du match", () => {
  it("« Relancer les sans réponse » ouvre le match côté coach et ne relance pas", async () => {
    await renderWithClient(<ActionItem action={action("CONVOCATION_SENT")} answer={jest.fn()} disabled={false} />);
    await fireEvent.press(screen.getByRole("button", { name: "Relancer les sans réponse" }));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/matchs/m1?section=coach");
    expect(teamLifeApi.remind).not.toHaveBeenCalled();
  });

  it("« Demander les disponibilités » n'a pas changé", async () => {
    jest.mocked(teamLifeApi.openAvailability).mockResolvedValue({} as never);
    await renderWithClient(<ActionItem action={action("ASK_AVAILABILITY")} answer={jest.fn()} disabled={false} />);
    await fireEvent.press(screen.getByRole("button", { name: "Demander les disponibilités" }));
    expect(teamLifeApi.openAvailability).toHaveBeenCalledWith("club-demo", "coach", "m1");
    expect(teamLifeApi.remind).not.toHaveBeenCalled();
  });
});
