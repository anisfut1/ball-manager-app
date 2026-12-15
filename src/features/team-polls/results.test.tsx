import { Alert } from "react-native";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import TeamPollResultsScreen from "@/app/(app)/c/[clubSlug]/equipes/[teamId]/sondages/[pollId]";
import NewTeamPollScreen from "@/app/(app)/c/[clubSlug]/equipes/[teamId]/sondages/nouveau";
import { teamPollsApi, type TeamPollRecipientListDto, type TeamPollResultsDto } from "@/api/endpoints/teamPolls";
import { ApiError } from "@/api/errors";
import { renderWithClient, summary } from "./test-utils";

let mockCanManage = true;
let mockRolesLoading = false;
let mockParams: Record<string, string> = { teamId: "t1", pollId: "p1" };
jest.mock("@expo/vector-icons", () => jest.requireActual("./test-utils").iconMock());
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: ({ options }: { options?: { headerRight?: () => unknown } }) => options?.headerRight?.() ?? null }, useLocalSearchParams: () => mockParams }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris", people: [{ licencieId: "coach" }, { licencieId: "parent" }] }) }));
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ loading: mockRolesLoading, roles: { coachTeams: [], isClubAdmin: false } }) }));
jest.mock("@/features/team/useTeamOverview", () => ({
  useTeamOverview: () => ({ isPending: mockRolesLoading, fetchStatus: "idle", error: null, refetch: jest.fn(), data: mockRolesLoading ? undefined : { as: "coach", data: { team: { name: "U15F" }, canManage: mockCanManage } } }),
}));
jest.mock("@/api/endpoints/polls", () => ({ pollsApi: { respond: jest.fn(), detail: jest.fn() } }));
jest.mock("@/api/endpoints/teamPolls", () => ({
  teamPollsApi: { list: jest.fn(), results: jest.fn(), recipients: jest.fn(), remind: jest.fn(), close: jest.fn(), remove: jest.fn(), create: jest.fn(), reopen: jest.fn() },
  teamPollTokens: (ids: string[]) => ids.map((i) => `as:${i}`),
}));

const api = jest.mocked(teamPollsApi);
const PEOPLE = ["coach", "parent"];

const results = (over: Partial<TeamPollResultsDto> = {}, reminders: Partial<TeamPollResultsDto["reminders"]> = {}): TeamPollResultsDto => ({
  pollId: "p1",
  title: null,
  answerType: "single",
  status: "sent",
  open: true,
  closesAt: "2099-12-20T18:00:00Z",
  totals: { targeted: 12, reachable: 10, unreachable: 2, answered: 7, noResponse: 3, unreachableNoResponse: 2 },
  options: [
    { id: "o1", label: "Samedi", count: 4 },
    { id: "o2", label: "Dimanche", count: 3 },
  ],
  byCategory: [],
  reminders: { used: 1, max: 3, nextAllowedAt: null, history: [], ...reminders },
  ...over,
});
const person = (id: string, over: Record<string, unknown> = {}) => ({ licencieId: id, firstName: `Prénom${id}`, lastName: `Nom${id}`, category: null, team: null, reachable: true, response: null, answeredAt: null, ...over });
const page = (recipients: unknown[], nextCursor: string | null = null): TeamPollRecipientListDto => ({ recipients, total: recipients.length, nextCursor }) as TeamPollRecipientListDto;

async function open(r = results()) {
  api.results.mockResolvedValue(r);
  await renderWithClient(<TeamPollResultsScreen />);
  await screen.findByLabelText(/^Réponses : /);
}

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  mockCanManage = true;
  mockRolesLoading = false;
  mockParams = { teamId: "t1", pollId: "p1" };
  Object.values(api).forEach((f) => jest.mocked(f).mockReset());
  api.list.mockResolvedValue({ polls: [summary("p1", { question: "Quel jour pour le tournoi ?" })] });
  api.recipients.mockResolvedValue(page([person("a"), person("b")]));
  jest.mocked(router.replace).mockReset();
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => alertSpy.mockRestore());

describe("résultats : chiffres et barres", () => {
  it("les 3 chiffres", async () => {
    await open();
    expect(screen.getByLabelText("Réponses : 7/12")).toBeTruthy();
    expect(screen.getByLabelText("Sans réponse : 3")).toBeTruthy();
    expect(screen.getByLabelText("Non joignables : 2")).toBeTruthy();
    expect(await screen.findByText("Quel jour pour le tournoi ?")).toBeTruthy();
  });

  it("choix unique : barres en % de `answered` (4/7 = 57 %, 3/7 = 43 %)", async () => {
    await open();
    expect(screen.getByLabelText("Samedi : 4 réponses, 57 %")).toBeTruthy();
    expect(screen.getByLabelText("Dimanche : 3 réponses, 43 %")).toBeTruthy();
  });

  it("choix multiples : « % des répondants » sur la même base", async () => {
    await open(results({ answerType: "multiple" }));
    expect(screen.getByLabelText("Samedi : 4 réponses, 57 % des répondants")).toBeTruthy();
    expect(screen.getByText("4 · 57 % des répondants")).toBeTruthy();
  });

  it("texte libre : pas de barres", async () => {
    await open(results({ answerType: "text", options: [] }));
    expect(screen.queryByText("Résultats")).toBeNull();
    expect(screen.queryByText(/ %/)).toBeNull();
  });

  it("après l'envoi : « Envoyé à N personnes (M joignables) » avec les chiffres figés", async () => {
    mockParams = { teamId: "t1", pollId: "p1", sent: "1", targeted: "12", reachable: "10" };
    await open();
    expect(screen.getByText("Envoyé à 12 personnes (10 joignables)")).toBeTruthy();
  });

  it("un 404 : « Sondage introuvable » et retour à l'équipe", async () => {
    api.results.mockRejectedValue(new ApiError("not_found", "Sondage introuvable.", 404, "POLL_NOT_FOUND"));
    await renderWithClient(<TeamPollResultsScreen />);
    expect(await screen.findByText("Sondage introuvable")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Retour à l'équipe" }));
    expect(router.replace).toHaveBeenCalledWith("/c/club-demo/equipes/t1");
  });
});

describe("résultats : destinataires", () => {
  it("premier onglet « Sans réponse » : status no_response, « Prénom Nom »", async () => {
    await open();
    await waitFor(() => expect(api.recipients).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", { status: "no_response" }));
    expect(await screen.findByText("Prénoma Noma")).toBeTruthy();
  });

  it("le changement d'onglet appelle `recipients` avec le bon statut", async () => {
    api.recipients.mockImplementation(async (_s, _p, _id, q) => (q?.status === "answered" ? page([person("c", { response: { optionIds: ["o1"], optionLabels: ["Samedi"], text: null }, answeredAt: "2026-12-10T10:00:00Z" })]) : page([person("a")])));
    await open();
    await fireEvent.press(screen.getByRole("tab", { name: "Réponses" }));
    await waitFor(() => expect(api.recipients).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", { status: "answered" }));
    expect(await screen.findByText("Prénomc Nomc")).toBeTruthy();
    expect(screen.getAllByText("Samedi")).toHaveLength(2); // la barre et la réponse
    expect(screen.getByText(/10 déc\./)).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Non joignables" }));
    await waitFor(() => expect(api.recipients).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", { status: "unreachable" }));
  });

  it("une réponse texte est visible du coach", async () => {
    api.recipients.mockResolvedValue(page([person("c", { response: { optionIds: [], optionLabels: [], text: "Plutôt le soir" }, answeredAt: "2026-12-10T10:00:00Z" })]));
    await open(results({ answerType: "text", options: [] }));
    await fireEvent.press(screen.getByRole("tab", { name: "Réponses" }));
    expect(await screen.findByText("Plutôt le soir")).toBeTruthy();
  });

  it("une réponse texte longue (1000 caractères) n'est jamais tronquée, la date garde sa ligne", async () => {
    const long = `${"Très long avis. ".repeat(66)}Fin.`.slice(0, 1000);
    api.recipients.mockResolvedValue(page([person("c", { response: { optionIds: [], optionLabels: [], text: long }, answeredAt: "2026-12-10T10:00:00Z" })]));
    await open(results({ answerType: "text", options: [] }));
    await fireEvent.press(screen.getByRole("tab", { name: "Réponses" }));
    const text = await screen.findByText(long);
    expect(text.props.numberOfLines).toBeUndefined();
    expect(screen.getByText(/10 déc\./)).toBeTruthy();
  });

  it("« Voir plus » envoie le cursor, puis disparaît à la dernière page", async () => {
    api.recipients.mockResolvedValueOnce(page([person("a")], "cur-2")).mockResolvedValueOnce(page([person("b")], null));
    await open();
    await screen.findByText("Prénoma Noma");
    await fireEvent.press(screen.getByRole("button", { name: "Voir plus" }));
    await waitFor(() => expect(api.recipients).toHaveBeenLastCalledWith("club-demo", PEOPLE, "p1", { status: "no_response", cursor: "cur-2" }));
    expect(await screen.findByText("Prénomb Nomb")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("sentinelle (b) : ni e-mail, ni téléphone, ni numéro de licence, même si la fixture en contient", async () => {
    api.recipients.mockResolvedValue(page([person("a", { email: "secret@example.org", phone: "0612345678", licenceNumber: "BC123456", licenseNumber: "BC123456", mobile: "0712345678" })]));
    await open();
    await screen.findByText("Prénoma Noma");
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/secret@example|0612345678|0712345678|BC123456/);
  });
});

const remindBtn = () => screen.getByRole("button", { name: "Relancer les sans-réponse" });
const sendBtn = () => screen.findByRole("button", { name: "Relancer" });
const disabled = (el: { props: { accessibilityState?: { disabled?: boolean } } }) => el.props.accessibilityState?.disabled === true;

describe("relance", () => {
  it.each([
    ["sondage clos", results({ open: false, status: "closed" })],
    ["personne à relancer", results({ totals: { targeted: 12, reachable: 10, unreachable: 2, answered: 10, noResponse: 0, unreachableNoResponse: 2 } })],
    ["limite atteinte", results({}, { used: 3 })],
    ["trop tôt", results({}, { nextAllowedAt: "2099-01-01T08:00:00Z" })],
  ])("bouton désactivé : %s", async (_name, r) => {
    await open(r);
    expect(disabled(remindBtn())).toBe(true);
    await fireEvent.press(remindBtn());
    expect(screen.queryByRole("button", { name: "Relancer" })).toBeNull();
    expect(api.remind).not.toHaveBeenCalled();
  });

  it("trop tôt : « Prochaine relance possible … »", async () => {
    await open(results({}, { nextAllowedAt: "2099-01-01T08:00:00Z" }));
    expect(screen.getByText(/^Prochaine relance possible /)).toBeTruthy();
  });

  it("feuille : résumé, compteur, aide « pas dans la notification » (sentinelle c) et jamais « visible des joueurs »", async () => {
    await open();
    await fireEvent.press(remindBtn());
    expect(await screen.findByText("3 personnes joignables n'ont pas répondu")).toBeTruthy();
    expect(screen.getByText("Le message est gardé dans l'historique, il n'apparaît pas dans la notification.")).toBeTruthy();
    expect(screen.getByLabelText("Message (facultatif)")).toBeTruthy();
    expect(screen.getByText("0/300")).toBeTruthy();
    expect(screen.getAllByText("Relances : 1/3").length).toBeGreaterThan(0);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/visible des joueurs|voient le message/i);
  });

  it("l'envoi transmet le message ; succès : la feuille se ferme et les résultats se rechargent", async () => {
    api.remind.mockResolvedValue({ reminded: 3, reminders: { used: 2, max: 3, nextAllowedAt: "2099-01-01T08:00:00Z", history: [] } });
    await open();
    await fireEvent.press(remindBtn());
    await fireEvent.changeText(await screen.findByLabelText("Message (facultatif)"), "  Merci de répondre  ");
    await fireEvent.press(await sendBtn());
    await waitFor(() => expect(api.remind).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", { message: "Merci de répondre" }));
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Relancer" })).toBeNull());
  });

  it("sans message : aucun `message` envoyé", async () => {
    api.remind.mockResolvedValue({ reminded: 3, reminders: { used: 2, max: 3, nextAllowedAt: null, history: [] } });
    await open();
    await fireEvent.press(remindBtn());
    await fireEvent.press(await sendBtn());
    await waitFor(() => expect(api.remind).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", {}));
  });

  it("REMIND_TOO_SOON : son message s'affiche sous le bouton, la feuille reste ouverte", async () => {
    api.remind.mockRejectedValue(new ApiError("conflict", "Prochaine relance possible demain à 08:00.", 409, "REMIND_TOO_SOON"));
    await open();
    await fireEvent.press(remindBtn());
    await fireEvent.press(await sendBtn());
    expect(await screen.findByText("Prochaine relance possible demain à 08:00.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Relancer" })).toBeTruthy();
  });

  it("POLL_CLOSED : les résultats sont rechargés", async () => {
    api.remind.mockRejectedValue(new ApiError("conflict", "Ce sondage est clos.", 409, "POLL_CLOSED"));
    await open();
    await fireEvent.press(remindBtn());
    await fireEvent.press(await sendBtn());
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
  });

  it("historique du plus récent au plus ancien", async () => {
    const history = [
      { id: "h1", at: "2026-12-01T09:00:00Z", automatic: true, by: null, count: 8, message: null, recipients: 8, answeredSince: 2 },
      { id: "h2", at: "2026-12-08T09:00:00Z", automatic: false, by: { kind: "licencie" as const, firstName: "Karim" }, count: 5, message: "Dernier rappel", recipients: 5, answeredSince: 1 },
    ];
    await open(results({}, { history }));
    const text = JSON.stringify(screen.toJSON());
    expect(text.indexOf("Par Karim")).toBeGreaterThan(-1);
    expect(text.indexOf("Par Karim")).toBeLessThan(text.indexOf("Automatique"));
    expect(screen.getByText("5 relancées · 1 ont répondu depuis")).toBeTruthy();
    expect(screen.getByText("Dernier rappel")).toBeTruthy();
  });
});

const menu = async () => fireEvent.press(await screen.findByRole("button", { name: "Actions du sondage" }));
const choose = async (button: { onPress?: () => void } | undefined) => act(async () => button?.onPress?.());
const lastAlert = () => alertSpy.mock.calls[alertSpy.mock.calls.length - 1] as [string, string, { text: string; style?: string; onPress?: () => void }[]];

describe("clore et supprimer", () => {
  it("clore : textes de la maquette, « Annuler » n'appelle aucune API", async () => {
    await open();
    await menu();
    await fireEvent.press(await screen.findByRole("button", { name: "Clore le sondage" }));
    const [title, message, buttons] = lastAlert();
    expect([title, message]).toEqual(["Clore ce sondage ?", "Plus personne ne pourra répondre."]);
    expect(buttons.map((b) => b.text)).toEqual(["Annuler", "Clore"]);
    // La feuille reste ouverte pendant l'alerte (sinon iOS peut la perdre) ; « Annuler » ne change rien.
    expect(screen.getByRole("button", { name: "Supprimer le sondage" })).toBeTruthy();
    await choose(buttons[0]);
    expect(screen.getByRole("button", { name: "Supprimer le sondage" })).toBeTruthy();
    expect(api.close).not.toHaveBeenCalled();
  });

  it("clore confirmé : appelle l'API puis recharge", async () => {
    api.close.mockResolvedValue({} as never);
    await open();
    await menu();
    await fireEvent.press(await screen.findByRole("button", { name: "Clore le sondage" }));
    await choose(lastAlert()[2][1]);
    await waitFor(() => expect(api.close).toHaveBeenCalledWith("club-demo", PEOPLE, "p1"));
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("button", { name: "Supprimer le sondage" })).toBeNull();
  });

  it("sondage clos : seule l'action « Supprimer » est proposée", async () => {
    await open(results({ open: false, status: "closed" }));
    await menu();
    expect(screen.queryByRole("button", { name: "Clore le sondage" })).toBeNull();
    expect(screen.getByRole("button", { name: "Supprimer le sondage" })).toBeTruthy();
  });

  it("supprimer : textes de la maquette avec le nombre de réponses, style destructive", async () => {
    await open();
    await menu();
    await fireEvent.press(await screen.findByRole("button", { name: "Supprimer le sondage" }));
    const [title, message, buttons] = lastAlert();
    expect(title).toBe("Supprimer ce sondage ?");
    expect(message).toBe("Ses 7 réponses et son historique de relances seront effacés. Cette action est irréversible.");
    expect(buttons.map((b) => [b.text, b.style])).toEqual([["Annuler", "cancel"], ["Supprimer", "destructive"]]);
    await choose(buttons[0]);
    expect(api.remove).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("supprimer confirmé : retour à la page d'équipe", async () => {
    api.remove.mockResolvedValue(undefined as never);
    await open();
    await menu();
    await fireEvent.press(await screen.findByRole("button", { name: "Supprimer le sondage" }));
    await choose(lastAlert()[2][1]);
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("club-demo", PEOPLE, "p1"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/c/club-demo/equipes/t1"));
  });
});

describe("titre dans l'en-tête", () => {
  it("avec titre : le titre du résultat, puis la question de la liste", async () => {
    await open(results({ title: "Tournoi de Noël" }));
    expect(await screen.findByText("Tournoi de Noël")).toBeTruthy();
    expect(screen.getByText("Quel jour pour le tournoi ?")).toBeTruthy();
  });
  it("sans titre : la question seule, sans doublon", async () => {
    await open();
    await screen.findByText("Quel jour pour le tournoi ?");
    expect(screen.getAllByText("Quel jour pour le tournoi ?")).toHaveLength(1);
  });
});

describe("rouvrir", () => {
  const sheetTitle = () => screen.queryByText("Rouvrir ce sondage ?");
  const reopenButton = () => screen.getByRole("button", { name: "Rouvrir" });
  async function openSheet(r = results({ open: false, status: "closed" })) {
    await open(r);
    await menu();
    await fireEvent.press(await screen.findByRole("button", { name: "Rouvrir le sondage" }));
    await screen.findByText("Rouvrir ce sondage ?");
  }

  it("visible si le sondage est clos ou échu, absente s'il est ouvert (« Clore » reste là)", async () => {
    await open(results({ open: false, status: "sent", closesAt: "2020-01-01T10:00:00Z" }));
    await menu();
    expect(await screen.findByRole("button", { name: "Rouvrir le sondage" })).toBeTruthy();
  });
  it("ouvert : pas de « Rouvrir le sondage »", async () => {
    await open();
    await menu();
    expect(await screen.findByRole("button", { name: "Clore le sondage" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Rouvrir le sondage" })).toBeNull();
  });

  it("date d'origine future : « Garder » coché par défaut, texte de la feuille, l'appel part sans closesAt, puis rechargement et fermeture", async () => {
    api.reopen.mockResolvedValue({} as never);
    await openSheet();
    expect(screen.getByText("Les joueurs pourront de nouveau répondre. Les réponses reçues sont conservées. Ceux qui n'ont pas répondu seront prévenus.")).toBeTruthy();
    expect(screen.getByRole("radio", { name: /^Garder la date de fin \(/ }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole("radio", { name: "Choisir une nouvelle date" }).props.accessibilityState.checked).toBe(false);
    expect(screen.queryByRole("button", { name: "Autre date…" })).toBeNull();
    await fireEvent.press(reopenButton());
    await waitFor(() => expect(api.reopen).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", undefined));
    await waitFor(() => expect(api.results).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(sheetTitle()).toBeNull());
  });

  it("« Choisir une nouvelle date » : le calendrier apparaît, bouton désactivé tant qu'aucune date n'est choisie, puis closesAt envoyé", async () => {
    api.reopen.mockResolvedValue({} as never);
    await openSheet();
    await fireEvent.press(screen.getByRole("radio", { name: "Choisir une nouvelle date" }));
    expect(reopenButton().props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByRole("tab", { name: "1 semaine" }));
    expect(reopenButton().props.accessibilityState.disabled).toBeFalsy();
    await fireEvent.press(reopenButton());
    await waitFor(() => expect(api.reopen).toHaveBeenCalledWith("club-demo", PEOPLE, "p1", expect.stringMatching(/^20\d\d-\d\d-\d\dT/)));
  });

  it("date d'origine passée : pas de « Garder », choix obligatoire, bouton désactivé tant qu'il n'y en a pas", async () => {
    api.reopen.mockResolvedValue({} as never);
    await openSheet(results({ open: false, status: "sent", closesAt: "2020-01-01T10:00:00Z" }));
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByRole("tab", { name: "3 jours" })).toBeTruthy();
    expect(reopenButton().props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(reopenButton());
    expect(api.reopen).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("tab", { name: "3 jours" }));
    await fireEvent.press(reopenButton());
    await waitFor(() => expect(api.reopen).toHaveBeenCalledTimes(1));
    expect(api.reopen.mock.calls[0]![3]).toEqual(expect.any(String));
  });

  it("TOO_MANY_OPEN_TEAM_POLLS : bandeau rouge dans la feuille, qui reste ouverte, sans rechargement", async () => {
    api.reopen.mockRejectedValue(new ApiError("conflict", "Cette équipe a déjà 5 sondages ouverts.", 409, "TOO_MANY_OPEN_TEAM_POLLS"));
    await openSheet();
    await fireEvent.press(reopenButton());
    expect(await screen.findByText("Cette équipe a déjà 5 sondages ouverts.")).toBeTruthy();
    expect(sheetTitle()).toBeTruthy();
    expect(api.results).toHaveBeenCalledTimes(1);
  });

  it("sentinelle (a) : ouvrir puis fermer la feuille n'appelle jamais `reopen`", async () => {
    await openSheet();
    await fireEvent.press(screen.getByRole("button", { name: "Fermer" }));
    await waitFor(() => expect(sheetTitle()).toBeNull());
    expect(api.reopen).not.toHaveBeenCalled();
  });
});

describe("sentinelles", () => {
  it("(a) canManage faux : ni résultats, ni création, aucune requête", async () => {
    mockCanManage = false;
    await renderWithClient(<TeamPollResultsScreen />);
    expect(screen.getByText("Réservé aux coachs")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Actions du sondage" })).toBeNull();
    await renderWithClient(<NewTeamPollScreen />);
    expect(screen.queryByRole("button", { name: "Envoyer le sondage" })).toBeNull();
    expect(api.results).not.toHaveBeenCalled();
    expect(api.recipients).not.toHaveBeenCalled();
    expect(api.list).not.toHaveBeenCalled();
  });

  it("CoachGate : tant que les rôles chargent, pas de « Réservé aux coachs »", async () => {
    mockCanManage = false;
    mockRolesLoading = true;
    await renderWithClient(<TeamPollResultsScreen />);
    expect(screen.queryByText("Réservé aux coachs")).toBeNull();
  });

  it("(d) sondage clos : aucune réponse ni relance n'est envoyée, et aucun contrôle de réponse n'est rendu", async () => {
    const { pollsApi } = jest.requireMock("@/api/endpoints/polls") as { pollsApi: { respond: jest.Mock } };
    await open(results({ open: false, status: "closed" }));
    await fireEvent.press(remindBtn());
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(pollsApi.respond).not.toHaveBeenCalled();
    expect(api.remind).not.toHaveBeenCalled();
  });
});
