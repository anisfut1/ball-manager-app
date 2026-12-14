import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import type { ClubPollAction } from "@/api/endpoints/polls";
import { ActionItem } from "./ActionCards";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} /> };
});
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));

const response = { optionIds: ["a"], textAnswer: null, updatedAt: "2026-10-14T10:00:00Z" };
type Person = ClubPollAction["people"][number];
const lina: Person = { licencieId: "lina", firstName: "Lina", currentResponse: null, reminded: false };
const adam: Person = { licencieId: "adam", firstName: "Adam", currentResponse: response, reminded: false };

function action(poll: Partial<ClubPollAction["poll"]>, people: Person[]): ClubPollAction {
  return { type: "CLUB_POLL", open: true, poll: { id: "p1", scope: "club", question: "Qui vient au tournoi de Noël ?", details: null, answerType: "single", options: [{ id: "a", label: "Oui" }], closesAt: "2099-12-20T18:00:00Z", teamName: null, ...poll }, people };
}
const renderCard = (a: ClubPollAction) => render(<ActionItem action={a} answer={jest.fn()} disabled={false} />);

describe("carte de sondage sur l'accueil", () => {
  it.each([
    ["club", {}, "Sondage du club"],
    ["équipe nommée", { scope: "team", teamName: "U15F" }, "Sondage de l'équipe · U15F"],
    ["équipe sans nom", { scope: "team", teamName: null }, "Sondage de l'équipe"],
  ] as const)("surtitre : %s", async (_, poll, eyebrow) => {
    await renderCard(action({ ...poll }, [lina]));
    expect(screen.getByText(eyebrow)).toBeTruthy();
  });

  it("question, échéance, « Pour … » seulement avec plusieurs personnes, et ouverture de l'écran de réponse", async () => {
    await renderCard(action({}, [lina, adam]));
    expect(screen.getByText("Qui vient au tournoi de Noël ?")).toBeTruthy();
    expect(screen.getByText("Pour Lina et Adam")).toBeTruthy();
    expect(screen.getByText(/^Jusqu'à /)).toBeTruthy();
    fireEvent.press(screen.getByRole("button"));
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/sondages/p1");
  });

  it("une seule personne : pas de ligne « Pour »", async () => {
    await renderCard(action({}, [lina]));
    expect(screen.queryByText(/^Pour /)).toBeNull();
  });

  it.each([
    ["équipe", { scope: "team", teamName: "U15F" }, "Ton coach attend ta réponse"],
    ["club", { scope: "club" }, "Le club attend ta réponse"],
  ] as const)("relance (%s) : badge d'attente", async (_, poll, label) => {
    await renderCard(action({ ...poll }, [{ ...lina, reminded: true }]));
    expect(screen.getByText(label)).toBeTruthy();
  });

  it("pas de badge quand la personne relancée a déjà répondu", async () => {
    await renderCard(action({ scope: "team", teamName: "U15F" }, [{ ...adam, reminded: true }]));
    expect(screen.queryByText(/attend ta réponse/)).toBeNull();
  });
});
