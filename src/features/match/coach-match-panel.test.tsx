import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { teamLifeApi, type MatchTeamLifeDto } from "@/api/endpoints/teamLife";
import { ApiError } from "@/api/errors";
import { REMIND_HELP } from "@/features/reminders/reminder-model";
import { entry, renderWithClient, reminders } from "@/features/reminders/test-fixtures";
import { CoachMatchPanel } from "./CoachMatchPanel";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));
jest.mock("./LaundrySheet", () => ({ LaundrySheet: () => null }));
jest.mock("@/api/endpoints/teamLife", () => ({ teamLifeApi: { remind: jest.fn(), openAvailability: jest.fn() } }));

const remind = jest.mocked(teamLifeApi.remind);

function match(over: { sent?: boolean; closed?: boolean; noResponse?: number; pending?: number } = {}): MatchTeamLifeDto {
  const { sent = false, closed = false, noResponse = 3, pending = 2 } = over;
  return {
    match: { id: "m1" },
    canManage: true,
    matchClosed: closed,
    availability: { openedAt: "2026-12-01T09:00:00Z", remindedAt: null, reminders: reminders({ history: [entry("a1", "Message dispo")] }), counts: { available: 5, unavailable: 1, uncertain: 0, noResponse }, roster: [] },
    laundry: { assignee: null },
    convocation: {
      id: "c1", revision: 1, sentAt: sent ? "2026-12-02T09:00:00Z" : null, draft: {}, hasUnsentChanges: false, remindedAt: null, matchChanges: [],
      reminders: reminders({ used: 2, history: [entry("c1", "Message convocation")] }),
      counts: { convoked: 8, confirmed: 5, declined: 1, pending }, recipients: [],
      sent: sent ? { meetingAt: null, meetingPoint: null, coachMessage: null, matchSnapshot: {} } : null,
    },
  } as unknown as MatchTeamLifeDto;
}
const show = (data: MatchTeamLifeDto) => renderWithClient(<CoachMatchPanel data={data} as="coach" />);

beforeEach(() => remind.mockReset());

describe("match coach : relance", () => {
  it("rien n'est envoyé au rendu (sentinelle a)", async () => {
    await show(match());
    expect(remind).not.toHaveBeenCalled();
  });

  it("avant l'envoi : carte Disponibilités, historique availability.reminders, jamais celui de la convocation", async () => {
    await show(match());
    expect(screen.getByText("Message dispo")).toBeTruthy();
    expect(screen.getByText("Relances : 1/3")).toBeTruthy();
    expect(screen.queryByText("Message convocation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Relancer les en attente" })).toBeNull();
  });

  it("après l'envoi : carte Convocation, historique convocation.reminders (2/3)", async () => {
    await show(match({ sent: true }));
    expect(screen.getByText("Message convocation")).toBeTruthy();
    expect(screen.getByText("Relances : 2/3")).toBeTruthy();
    expect(screen.queryByText("Message dispo")).toBeNull();
    expect(screen.queryByRole("button", { name: "Relancer les sans réponse" })).toBeNull();
  });

  it("le message est transmis au corps (avec le texte d'aide, sentinelle b)", async () => {
    remind.mockResolvedValue(match());
    await show(match());
    await fireEvent.press(screen.getByRole("button", { name: "Relancer les sans réponse" }));
    expect(await screen.findByText(REMIND_HELP)).toBeTruthy();
    expect(screen.getByText("3 personnes n'ont pas répondu")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Message (facultatif)"), " Merci de répondre ");
    await fireEvent.press(screen.getByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(remind).toHaveBeenCalledWith("club-demo", "coach", "m1", "Merci de répondre"));
  });

  it("sans message : null", async () => {
    remind.mockResolvedValue(match({ sent: true }));
    await show(match({ sent: true }));
    await fireEvent.press(screen.getByRole("button", { name: "Relancer les en attente" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(remind).toHaveBeenCalledWith("club-demo", "coach", "m1", null));
  });

  it("match clos : aucun bouton de relance", async () => {
    await show(match({ closed: true }));
    expect(screen.queryByRole("button", { name: /^Relancer/ })).toBeNull();
    await show(match({ closed: true, sent: true }));
    expect(screen.queryByRole("button", { name: /^Relancer/ })).toBeNull();
  });

  it("limite atteinte : bouton visible mais désactivé, avec la raison", async () => {
    const data = match();
    data.availability.reminders = { used: 3, max: 3, nextAllowedAt: null, history: [] };
    await show(data);
    const button = screen.getByRole("button", { name: "Relancer les sans réponse" });
    expect(button.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("Limite de relances atteinte.")).toBeTruthy();
  });

  it("REMIND_LIMIT_REACHED : le message du serveur s'affiche dans la feuille", async () => {
    remind.mockRejectedValue(new ApiError("conflict", "Tu as déjà relancé 3 fois.", 409, "REMIND_LIMIT_REACHED"));
    await show(match());
    await fireEvent.press(screen.getByRole("button", { name: "Relancer les sans réponse" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Relancer" }));
    expect(await screen.findByText("Tu as déjà relancé 3 fois.")).toBeTruthy();
  });
});
