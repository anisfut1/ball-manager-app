import { StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import NewTeamPollScreen from "@/app/(app)/c/[clubSlug]/equipes/[teamId]/sondages/nouveau";
import { teamPollsApi, type TeamPollDto } from "@/api/endpoints/teamPolls";
import { ApiError } from "@/api/errors";
import { colors } from "@/design";
import { renderWithClient } from "./test-utils";

jest.mock("@expo/vector-icons", () => jest.requireActual("./test-utils").iconMock());
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), SafeAreaView: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null }, useLocalSearchParams: () => ({ teamId: "t1" }) }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris", people: [{ licencieId: "coach" }, { licencieId: "parent" }] }) }));
let mockAdmin = false;
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ loading: false, roles: { isClubAdmin: mockAdmin, coachTeams: [{ id: "t1", name: "U15F" }, { id: "t2", name: "U13M" }] } }) }));
jest.mock("@/api/endpoints/teamLife", () => ({
  teamLifeApi: { teams: jest.fn(() => Promise.resolve({ teams: [{ id: "t3", name: "U11", sexe: null, active: true }, { id: "t1", name: "U15", sexe: "F", active: true }, { id: "t9", name: "Ancienne", sexe: null, active: false }] })) },
}));
jest.mock("@/features/team/useTeamOverview", () => ({
  useTeamOverview: () => ({ isPending: false, fetchStatus: "idle", error: null, refetch: jest.fn(), data: { as: "coach", data: { team: { name: "U15F" }, canManage: true } } }),
}));
jest.mock("@/api/endpoints/teamPolls", () => ({ teamPollsApi: { create: jest.fn() }, teamPollTokens: (ids: string[]) => ids.map((i) => `as:${i}`) }));

const create = jest.mocked(teamPollsApi.create);
const created = { id: "p9", targeted: 12, reachable: 10 } as TeamPollDto;

beforeEach(() => {
  mockAdmin = false;
  create.mockReset();
  jest.mocked(router.replace).mockReset();
  // Horloge figée : seule `Date` est simulée, les minuteries restent réelles.
  jest.useFakeTimers({ now: new Date("2026-12-14T10:00:00Z"), doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});
afterEach(() => jest.useRealTimers());

const send = () => screen.getByRole("button", { name: "Envoyer le sondage" });
async function fill() {
  await fireEvent.changeText(screen.getByLabelText("Titre"), "  Tournoi de Noël  ");
  await fireEvent.changeText(screen.getByLabelText("Question"), "  Quel jour pour le tournoi ?  ");
  await fireEvent.changeText(screen.getByLabelText("Choix 1"), "Samedi");
  await fireEvent.changeText(screen.getByLabelText("Choix 2"), "Dimanche");
}

describe("création d'un sondage d'équipe", () => {
  it("le bouton reste actif, même sur un formulaire vierge", async () => {
    await renderWithClient(<NewTeamPollScreen />);
    expect(send().props.accessibilityState.disabled).toBeFalsy();
  });

  it("équipe courante cochée d'office, les autres équipes coachées proposées", async () => {
    await renderWithClient(<NewTeamPollScreen />);
    expect(screen.getByRole("checkbox", { name: "U15F" }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: "U13M" }).props.accessibilityState.checked).toBe(false);
  });

  it("admin du club : toutes les équipes actives du club (même source que Entraînements)", async () => {
    mockAdmin = true;
    await renderWithClient(<NewTeamPollScreen />);
    expect(await screen.findByRole("checkbox", { name: "U11" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "U15F" }).props.accessibilityState.checked).toBe(true);
    expect(screen.queryByRole("checkbox", { name: "Ancienne" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "U13M" })).toBeNull();
  });

  it("poste le bon corps : équipe courante, J+3, tokens de toutes les personnes, valeurs par défaut", async () => {
    create.mockResolvedValue(created);
    await renderWithClient(<NewTeamPollScreen />);
    await fill();
    await fireEvent.press(send());
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith("club-demo", {
      title: "Tournoi de Noël",
      question: "Quel jour pour le tournoi ?",
      answerType: "single",
      options: ["Samedi", "Dimanche"],
      closesAt: "2026-12-17T10:00:00.000Z",
      teamIds: ["t1"],
      resultsVisibility: "staff",
      autoRemind: true,
      tokens: ["as:coach", "as:parent"],
    });
  });

  it("types, durée, équipes et interrupteurs se retrouvent dans le corps ; texte libre sans choix", async () => {
    create.mockResolvedValue(created);
    await renderWithClient(<NewTeamPollScreen />);
    await fireEvent.changeText(screen.getByLabelText("Titre"), "Idées");
    await fireEvent.changeText(screen.getByLabelText("Question"), "Des idées ?");
    await fireEvent.press(screen.getByRole("tab", { name: "Texte libre" }));
    expect(screen.queryByLabelText("Choix 1")).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "1 semaine" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "U13M" }));
    await fireEvent(screen.getByLabelText("Les joueurs voient les résultats"), "valueChange", true);
    await fireEvent(screen.getByLabelText("Relance automatique 48 h avant la fin"), "valueChange", false);
    await fireEvent.press(send());
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    const body = create.mock.calls[0]![1];
    expect(body).not.toHaveProperty("options");
    expect(body).toMatchObject({ answerType: "text", teamIds: ["t1", "t2"], closesAt: "2026-12-21T10:00:00.000Z", resultsVisibility: "respondents", autoRemind: false });
  });

  it("choix : 2 au départ, ajout et retrait, jamais moins de 2", async () => {
    await renderWithClient(<NewTeamPollScreen />);
    expect(screen.queryByRole("button", { name: /^Retirer le choix/ })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter un choix" }));
    expect(screen.getByLabelText("Choix 3")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Retirer le choix 3" }));
    expect(screen.queryByLabelText("Choix 3")).toBeNull();
  });

  it("une erreur 409 s'affiche sous le bouton et l'écran ne navigue pas", async () => {
    create.mockRejectedValue(new ApiError("conflict", "Cette équipe a déjà 5 sondages ouverts.", 409, "TOO_MANY_OPEN_TEAM_POLLS"));
    await renderWithClient(<NewTeamPollScreen />);
    await fill();
    await fireEvent.press(send());
    expect(await screen.findByText("Cette équipe a déjà 5 sondages ouverts.")).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("après un succès, on arrive sur les résultats (replace) avec les chiffres figés à l'envoi", async () => {
    create.mockResolvedValue(created);
    await renderWithClient(<NewTeamPollScreen />);
    await fill();
    await act(async () => {
      await fireEvent.press(send());
    });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/c/club-demo/equipes/t1/sondages/p9?sent=1&targeted=12&reachable=10"));
  });

  describe("titre obligatoire", () => {
    it("sans titre : l'erreur s'affiche à l'appui sur « Envoyer » et rien n'est envoyé", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fireEvent.changeText(screen.getByLabelText("Question"), "Quel jour ?");
      await fireEvent.changeText(screen.getByLabelText("Choix 1"), "Samedi");
      await fireEvent.changeText(screen.getByLabelText("Choix 2"), "Dimanche");
      expect(screen.queryByText("Donne un titre au sondage.")).toBeNull();
      await fireEvent.press(send());
      expect(screen.getByText("Donne un titre au sondage.")).toBeTruthy();
      expect(screen.getByText("Corrige les champs en rouge avant d'envoyer.")).toBeTruthy();
      expect(create).not.toHaveBeenCalled();
    });

    it("81 caractères : erreur, rien n'est envoyé ; aide et compteur visibles", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      expect(screen.getByText("Court, visible sur la carte du sondage (ex. Tournoi de Noël).")).toBeTruthy();
      expect(screen.getByText("0/80")).toBeTruthy();
      await fill();
      await fireEvent.changeText(screen.getByLabelText("Titre"), "a".repeat(81));
      expect(screen.getByText("Le titre fait 80 caractères au plus.")).toBeTruthy();
      await fireEvent.press(send());
      expect(create).not.toHaveBeenCalled();
    });

    it("titre valide : `create` reçoit le titre sans espaces autour", async () => {
      create.mockResolvedValue(created);
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.press(send());
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
      expect(create.mock.calls[0]![1].title).toBe("Tournoi de Noël");
    });
  });

  describe("erreurs en rouge", () => {
    const colorOf = (el: { props: { style?: unknown } }) => (StyleSheet.flatten(el.props.style as object) as { color?: string } | undefined)?.color;

    it("un choix en double : message sous les choix, couleur danger", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.changeText(screen.getByLabelText("Choix 2"), " samedi ");
      const message = screen.getByText("Deux choix sont identiques.");
      expect(colorOf(message)).toBe(colors.danger);
      await fireEvent.press(send());
      expect(create).not.toHaveBeenCalled();
    });

    it("question trop longue : sous le champ, en rouge", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.changeText(screen.getByLabelText("Question"), "a".repeat(201));
      expect(colorOf(screen.getByText("La question fait 200 caractères au plus."))).toBe(colors.danger);
    });

    const dangerTexts = () => screen.queryAllByText(/./).filter((t) => colorOf(t) === colors.danger);

    it("formulaire vierge : aucun texte en couleur danger", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      expect(dangerTexts()).toHaveLength(0);
      expect(screen.queryByText("Écris la question.")).toBeNull();
    });

    it("champ touché : son erreur apparaît, pas celle des autres champs", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fireEvent.changeText(screen.getByLabelText("Question"), "   ");
      expect(colorOf(screen.getByText("Écris la question."))).toBe(colors.danger);
      expect(screen.queryByText("Un choix est vide.")).toBeNull();
    });

    it("appui avec des erreurs : toutes s'affichent en rouge, aucune requête, haptique d'erreur", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fireEvent.press(send());
      expect(colorOf(screen.getByText("Écris la question."))).toBe(colors.danger);
      expect(colorOf(screen.getByText("Un choix est vide."))).toBe(colors.danger);
      expect(dangerTexts().length).toBeGreaterThanOrEqual(2); // la requête de test détecte bien le rouge
      expect(create).not.toHaveBeenCalled();
      expect(Haptics.notificationAsync).toHaveBeenCalledWith("error");
    });

    const BANNER = "Corrige les champs en rouge avant d'envoyer.";

    it("bandeau : absent à l'ouverture, visible après un appui avec erreurs, disparu une fois corrigé", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      expect(screen.queryByText(BANNER)).toBeNull();
      await fireEvent.press(send());
      expect(colorOf(screen.getByText(BANNER))).toBe(colors.danger);
      const tree = JSON.stringify(screen.toJSON());
      expect(tree.indexOf(BANNER)).toBeLessThan(tree.indexOf("Envoyer le sondage"));
      await fill();
      expect(screen.queryByText(BANNER)).toBeNull();
    });

    it("bandeau : jamais pour un formulaire valide", async () => {
      create.mockResolvedValue(created);
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.press(send());
      expect(screen.queryByText(BANNER)).toBeNull();
    });

    it("l'erreur du serveur prime sur le bandeau", async () => {
      create.mockRejectedValue(new ApiError("conflict", "Aucun joignable dans ces équipes.", 409, "POLL_EMPTY_AUDIENCE"));
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.press(send());
      await screen.findByText("Aucun joignable dans ces équipes.");
      await fireEvent.changeText(screen.getByLabelText("Question"), "");
      await fireEvent.press(send());
      expect(screen.getByText("Aucun joignable dans ces équipes.")).toBeTruthy();
      expect(screen.queryByText(BANNER)).toBeNull();
    });

    it("appui sans équipe cochée : l'erreur d'équipe s'affiche aussi", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.press(screen.getByRole("checkbox", { name: "U15F" }));
      await fireEvent.press(send());
      expect(colorOf(screen.getByText("Choisis au moins une équipe."))).toBe(colors.danger);
      expect(create).not.toHaveBeenCalled();
    });

    it("formulaire valide : l'envoi est inchangé, sans erreur ni haptique d'erreur", async () => {
      create.mockResolvedValue(created);
      jest.mocked(Haptics.notificationAsync).mockClear();
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      expect(dangerTexts()).toHaveLength(0);
      await fireEvent.press(send());
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
      expect(Haptics.notificationAsync).not.toHaveBeenCalledWith("error");
    });

    it("une erreur de champ n'est pas dupliquée dans la liste", async () => {
      await renderWithClient(<NewTeamPollScreen />);
      await fireEvent.changeText(screen.getByLabelText("Question"), "a".repeat(201));
      expect(screen.getAllByText("La question fait 200 caractères au plus.")).toHaveLength(1);
    });

    it("erreur du serveur : Banner danger juste au-dessus du bouton", async () => {
      create.mockRejectedValue(new ApiError("conflict", "Aucun joignable dans ces équipes.", 409, "POLL_EMPTY_AUDIENCE"));
      await renderWithClient(<NewTeamPollScreen />);
      await fill();
      await fireEvent.press(send());
      // Banner « danger » : texte et fond rouges (tokens), rôle « alert ».
      const message = await screen.findByText("Aucun joignable dans ces équipes.");
      expect(colorOf(message)).toBe(colors.danger);
      expect(JSON.stringify(screen.toJSON())).toContain('"accessibilityRole":"alert"');
      const tree = JSON.stringify(screen.toJSON());
      expect(tree.indexOf("Aucun joignable dans ces équipes.")).toBeLessThan(tree.indexOf("Envoyer le sondage"));
    });
  });
});
