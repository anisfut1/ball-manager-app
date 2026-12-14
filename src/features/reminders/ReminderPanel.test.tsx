import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { ApiError } from "@/api/errors";
import { ReminderPanel, type ReminderPanelProps } from "./ReminderPanel";
import { REMIND_HELP } from "./reminder-model";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));

const entry = (id: string, at: string, over: Record<string, unknown> = {}) => ({ id, at, automatic: false, by: { kind: "licencie" as const, firstName: "Karim" }, count: 5, message: null, ...over });
const status = (over: Partial<ReminderPanelProps["status"]> = {}): ReminderPanelProps["status"] => ({ used: 1, max: 3, nextAllowedAt: null, history: [], ...over });

async function setup(over: Partial<ReminderPanelProps> = {}) {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  await render(<ReminderPanel status={status()} pendingCount={4} closed={false} pendingLabel="4 personnes n'ont pas répondu" onSubmit={onSubmit} {...over} />);
  return onSubmit;
}
const opener = () => screen.getByRole("button", { name: "Relancer les sans-réponse" });
const isDisabled = (el: { props: { accessibilityState?: { disabled?: boolean } } }) => el.props.accessibilityState?.disabled === true;

describe("ReminderPanel : raisons de blocage", () => {
  it.each([
    ["closed", { closed: true }, "Clos."],
    ["nobody", { pendingCount: 0 }, "Personne à relancer."],
    ["limit", { status: status({ used: 3 }) }, "Limite de relances atteinte."],
    ["too_soon", { status: status({ nextAllowedAt: "2099-01-01T08:00:00Z" }) }, /^Prochaine relance possible /],
  ] as const)("%s : bouton désactivé avec sa raison", async (_n, props, text) => {
    const onSubmit = await setup(props);
    expect(isDisabled(opener())).toBe(true);
    expect(screen.getByText(text)).toBeTruthy();
    await fireEvent.press(opener());
    expect(screen.queryByRole("button", { name: "Relancer" })).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("aucun envoi au rendu : tout passe par un appui explicite", async () => {
    const onSubmit = await setup();
    expect(isDisabled(opener())).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("ReminderPanel : historique", () => {
  const history = [entry("h1", "2026-12-01T09:00:00Z", { automatic: true, by: null }), entry("h2", "2026-12-08T09:00:00Z", { message: "Dernier rappel" })];

  it("sans answeredSince : seulement le nombre de relancés, du plus récent au plus ancien", async () => {
    await setup({ status: status({ history }) });
    const text = JSON.stringify(screen.toJSON());
    expect(text.indexOf("Par Karim")).toBeLessThan(text.indexOf("Automatique"));
    expect(screen.getAllByText("5 relancées")).toHaveLength(2);
    expect(screen.getByText("Dernier rappel")).toBeTruthy();
    expect(text).not.toMatch(/ont répondu depuis/);
  });

  it("avec answeredSince : affiché", async () => {
    await setup({ status: status({ history: [entry("h", "2026-12-08T09:00:00Z", { answeredSince: 2 })] }) });
    expect(screen.getByText("5 relancées · 2 ont répondu depuis")).toBeTruthy();
  });
});

describe("ReminderPanel : feuille", () => {
  it("résumé, compteur, aide commune ; jamais « visible des familles »", async () => {
    await setup();
    await fireEvent.press(opener());
    expect(await screen.findByText("4 personnes n'ont pas répondu")).toBeTruthy();
    expect(screen.getByText(REMIND_HELP)).toBeTruthy();
    expect(screen.getByText("0/300")).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/visible des (familles|joueurs)/i);
  });

  it("onSubmit reçoit le message nettoyé, ou null s'il est vide ; la feuille se ferme au succès", async () => {
    const onSubmit = await setup();
    await fireEvent.press(opener());
    await fireEvent.changeText(await screen.findByLabelText("Message (facultatif)"), "  Merci  ");
    await fireEvent.press(screen.getByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(onSubmit).toHaveBeenLastCalledWith("Merci"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Relancer" })).toBeNull());

    await fireEvent.press(opener());
    await fireEvent.changeText(await screen.findByLabelText("Message (facultatif)"), "   ");
    await fireEvent.press(screen.getByRole("button", { name: "Relancer" }));
    await waitFor(() => expect(onSubmit).toHaveBeenLastCalledWith(null));
  });

  it("un message de plus de 300 caractères est refusé", async () => {
    const onSubmit = await setup();
    await fireEvent.press(opener());
    await fireEvent.changeText(await screen.findByLabelText("Message (facultatif)"), "a".repeat(301));
    expect(isDisabled(screen.getByRole("button", { name: "Relancer" }))).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Relancer" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("après une erreur : la feuille reste ouverte et le message s'affiche", async () => {
    const onSubmit = await setup();
    onSubmit.mockRejectedValue(new ApiError("conflict", "Prochaine relance possible demain à 08:00.", 409, "REMIND_TOO_SOON"));
    await fireEvent.press(opener());
    await fireEvent.press(await screen.findByRole("button", { name: "Relancer" }));
    expect(await screen.findByText("Prochaine relance possible demain à 08:00.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Relancer" })).toBeTruthy();
  });
});
