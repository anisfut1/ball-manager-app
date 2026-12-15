import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import PollScreen from "@/app/(app)/c/[clubSlug]/sondages/[pollId]";
import { pollsApi, type PollPublicDetailDto } from "@/api/endpoints/polls";
import { ApiError } from "@/api/errors";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ pollId: "p1" }) }));
jest.mock("@/auth/SessionProvider", () => ({
  useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris", people: [{ licencieId: "lina" }, { licencieId: "adam" }] }),
}));
jest.mock("@/api/endpoints/polls", () => ({ pollsApi: { detail: jest.fn(), respond: jest.fn() } }));

const detail = jest.mocked(pollsApi.detail);
const respond = jest.mocked(pollsApi.respond);

type Poll = PollPublicDetailDto["poll"];
type Person = PollPublicDetailDto["people"][number];
const OPTIONS = [
  { id: "o1", label: "Samedi matin" },
  { id: "o2", label: "Samedi après-midi" },
  { id: "o3", label: "Dimanche" },
];
const saved = (optionIds: string[] | null, textAnswer: string | null = null) => ({ optionIds, textAnswer, updatedAt: "2026-10-14T10:00:00Z" });
const lina = (currentResponse: Person["currentResponse"] = null): Person => ({ licencieId: "lina", firstName: "Lina", currentResponse, reminded: false });
const adam = (currentResponse: Person["currentResponse"] = null): Person => ({ licencieId: "adam", firstName: "Adam", currentResponse, reminded: false });

function make(over: Partial<PollPublicDetailDto> = {}, poll: Partial<Poll> = {}): PollPublicDetailDto {
  return {
    poll: { id: "p1", scope: "club", title: null, question: "Quand pour le tournoi ?", details: "Choisis ton créneau.", answerType: "single", options: OPTIONS, closesAt: "2099-12-20T18:00:00Z", teamName: null, ...poll },
    people: [lina()],
    open: true,
    results: null,
    resultsVisibility: "respondents",
    ...over,
  };
}

async function open(d: PollPublicDetailDto) {
  detail.mockResolvedValue(d);
  const client = newClient();
  await render(
    <QueryClientProvider client={client}>
      <PollScreen />
    </QueryClientProvider>,
  );
  await screen.findByText(d.poll.question);
}
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } });
const send = () => screen.queryByRole("button", { name: /^Envoyer pour|^Modifier la réponse/ });

beforeEach(() => {
  detail.mockReset();
  respond.mockReset();
});

describe("écran de réponse : titre", () => {
  it("titre en tête, puis la question", async () => {
    detail.mockResolvedValue(make({}, { title: "Tournoi de Noël" }));
    await render(<QueryClientProvider client={newClient()}><PollScreen /></QueryClientProvider>);
    expect(await screen.findByText("Tournoi de Noël")).toBeTruthy();
    expect(screen.getByText("Quand pour le tournoi ?")).toBeTruthy();
  });
  it("sans titre : la question seule, une fois", async () => {
    await open(make());
    expect(screen.getAllByText("Quand pour le tournoi ?")).toHaveLength(1);
  });
});

describe("écran de réponse : un seul choix", () => {
  it("on coche puis on envoie : licencieId du segment, un seul optionId", async () => {
    respond.mockResolvedValue(make({ people: [lina(saved(["o2"]))] }));
    await open(make());
    expect(send()!.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByRole("radio", { name: "Samedi après-midi" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Dimanche" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    await waitFor(() => expect(respond).toHaveBeenCalledTimes(1));
    expect(respond).toHaveBeenCalledWith("club-demo", ["lina", "adam"], "p1", { licencieId: "lina", optionIds: ["o3"] });
  });

  it("après un envoi réussi : on reste sur l'écran, le bouton devient « Modifier la réponse »", async () => {
    respond.mockResolvedValue(make({ people: [lina(saved(["o1"]))] }));
    await open(make());
    await fireEvent.press(screen.getByRole("radio", { name: "Samedi matin" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    expect(await screen.findByRole("button", { name: "Modifier la réponse" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Samedi matin" }).props.accessibilityState.checked).toBe(true);
  });
});

describe("écran de réponse : plusieurs choix", () => {
  it("deux cases → deux ids ; au moins une case requise", async () => {
    respond.mockResolvedValue(make({ people: [lina(saved(["o1", "o3"]))] }, { answerType: "multiple" }));
    await open(make({}, { answerType: "multiple" }));
    expect(send()!.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Samedi matin" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Dimanche" }));
    expect(screen.getByRole("checkbox", { name: "Samedi matin" }).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    await waitFor(() => expect(respond).toHaveBeenCalled());
    expect(respond.mock.calls[0]![3]).toEqual({ licencieId: "lina", optionIds: ["o1", "o3"] });
  });
});

describe("écran de réponse : texte libre", () => {
  it("bouton désactivé si vide ; envoi de textAnswer sans optionIds ; compteur n/1000", async () => {
    respond.mockResolvedValue(make({ people: [lina(saved(null, "Avec plaisir"))] }, { answerType: "text", options: [] }));
    await open(make({}, { answerType: "text", options: [] }));
    expect(screen.getByText("0/1000")).toBeTruthy();
    expect(send()!.props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Ta réponse"), "   ");
    expect(send()!.props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Ta réponse"), "Avec plaisir");
    expect(screen.getByText("12/1000")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    await waitFor(() => expect(respond).toHaveBeenCalled());
    expect(respond.mock.calls[0]![3]).toEqual({ licencieId: "lina", textAnswer: "Avec plaisir" });
    expect(respond.mock.calls[0]![3]).not.toHaveProperty("optionIds");
  });

  it("plus de 1000 caractères : bouton désactivé", async () => {
    await open(make({}, { answerType: "text", options: [] }));
    await fireEvent.changeText(screen.getByLabelText("Ta réponse"), "a".repeat(1001));
    expect(send()!.props.accessibilityState.disabled).toBe(true);
  });
});

describe("écran de réponse : deux personnes", () => {
  it("segments « Lina » / « Adam · répondu » ; première sans réponse par défaut ; le changement de segment recharge la bonne sélection", async () => {
    await open(make({ people: [lina(), adam(saved(["o2"]))] }));
    expect(screen.getByRole("tab", { name: "Lina" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Adam · répondu" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Lina" }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole("radio", { name: "Dimanche" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Adam · répondu" }));
    expect(screen.getByRole("radio", { name: "Samedi après-midi" }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole("radio", { name: "Dimanche" }).props.accessibilityState.checked).toBe(false);
    expect(screen.getByRole("button", { name: "Modifier la réponse" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Lina" }));
    expect(screen.getByRole("radio", { name: "Dimanche" }).props.accessibilityState.checked).toBe(false);
  });

  it("l'envoi part pour la personne du segment sélectionné", async () => {
    respond.mockResolvedValue(make({ people: [lina(), adam(saved(["o1"]))] }));
    await open(make({ people: [lina(saved(["o3"])), adam()] }));
    expect(screen.getByRole("tab", { name: "Adam" }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole("radio", { name: "Samedi matin" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Adam" }));
    await waitFor(() => expect(respond).toHaveBeenCalled());
    expect(respond.mock.calls[0]![3]).toEqual({ licencieId: "adam", optionIds: ["o1"] });
  });
});

describe("écran de réponse : sondage clos", () => {
  it("lecture seule : bandeau « Sondage clos », réponse cochée, aucun bouton d'envoi", async () => {
    await open(make({ open: false, people: [lina(saved(["o2"]))] }));
    expect(screen.getByText("Sondage clos", { exact: true })).toBeTruthy();
    expect(send()).toBeNull();
    expect(screen.getByRole("radio", { name: "Samedi après-midi" }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole("radio", { name: "Samedi matin" }).props.accessibilityState.disabled).toBe(true);
  });
});

describe("écran de réponse : résultats", () => {
  it("results null : pas de bloc « Résultats »", async () => {
    await open(make());
    expect(screen.queryByText("Résultats")).toBeNull();
  });

  it("results présents : une barre par choix, pourcentages sur `answered`, accessibilité", async () => {
    await open(make({ results: { answered: 8, options: [{ id: "o1", label: "Samedi matin", count: 6 }, { id: "o2", label: "Samedi après-midi", count: 2 }, { id: "o3", label: "Dimanche", count: 0 }] } }));
    expect(screen.getByText("Résultats")).toBeTruthy();
    expect(screen.getByLabelText("Samedi matin : 6 réponses, 75 %")).toBeTruthy();
    expect(screen.getByLabelText("Samedi après-midi : 2 réponses, 25 %")).toBeTruthy();
    expect(screen.getByLabelText("Dimanche : 0 réponses, 0 %")).toBeTruthy();
    expect(screen.getByText("8 réponses")).toBeTruthy();
  });
});

describe("écran de réponse : erreurs", () => {
  it("404 : « Sondage introuvable »", async () => {
    detail.mockRejectedValue(new ApiError("not_found", "x", 404));
    await render(
      <QueryClientProvider client={newClient()}>
        <PollScreen />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Sondage introuvable")).toBeTruthy();
    expect(screen.getByText("Il a peut-être été supprimé.")).toBeTruthy();
  });

  it("autre erreur au chargement : message et « Réessayer »", async () => {
    detail.mockRejectedValue(new ApiError("validation", "Réponse refusée", 400));
    await render(
      <QueryClientProvider client={newClient()}>
        <PollScreen />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Réponse refusée")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
  });

  it("400 à l'envoi : message du serveur affiché, aucun faux succès", async () => {
    respond.mockRejectedValue(new ApiError("validation", "Choix invalide.", 400, "POLL_ANSWER_INVALID"));
    await open(make());
    await fireEvent.press(screen.getByRole("radio", { name: "Dimanche" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    expect(await screen.findByText("Choix invalide.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Modifier la réponse" })).toBeNull();
    expect(screen.getByRole("button", { name: "Envoyer pour Lina" })).toBeTruthy();
  });

  it("409 POLL_CLOSED : le détail est rechargé (le sondage apparaît clos)", async () => {
    respond.mockRejectedValue(new ApiError("conflict", "Ce sondage est clos.", 409, "POLL_CLOSED"));
    await open(make());
    detail.mockResolvedValue(make({ open: false }));
    await fireEvent.press(screen.getByRole("radio", { name: "Dimanche" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    await waitFor(() => expect(detail).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(send()).toBeNull());
  });
});

describe("sentinelles", () => {
  it("(a) aucun prénom absent de detail.people n'est rendu (la session connaît Adam, pas le détail)", async () => {
    await open(make({ people: [lina()], results: { answered: 3, options: [{ id: "o1", label: "Samedi matin", count: 3 }] } }));
    expect(screen.queryByText(/Adam/)).toBeNull();
    expect(screen.queryByLabelText(/Adam/)).toBeNull();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Envoyer pour Lina" })).toBeTruthy();
  });

  it("(b) l'envoi n'est jamais appelé pour un licencieId absent de detail.people", async () => {
    await open(make({ people: [lina()] }));
    // La session connaît « adam », mais le détail ne le renvoie pas : ni segment, ni envoi.
    expect(screen.queryByRole("tab")).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "Dimanche" }));
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer pour Lina" }));
    await waitFor(() => expect(respond).toHaveBeenCalled());
    for (const call of respond.mock.calls) expect(["lina"]).toContain((call[3] as { licencieId: string }).licencieId);
  });

  it("(c) sondage texte : le bloc « Résultats » n'affiche aucun texte", async () => {
    await open(make({ people: [lina(saved(null, "Ma réponse privée"))], results: { answered: 5 } }, { answerType: "text", options: [] }));
    expect(screen.getByText("Résultats")).toBeTruthy();
    expect(screen.getByText("5 réponses")).toBeTruthy();
    expect(screen.queryAllByLabelText(/%/)).toHaveLength(0);
  });
});
