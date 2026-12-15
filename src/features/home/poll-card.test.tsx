import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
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

function action(poll: Partial<ClubPollAction["poll"]>, people: Person[], open = true): ClubPollAction {
  return { type: "CLUB_POLL", open, poll: { id: "p1", scope: "club", title: null, question: "Qui vient au tournoi de Noël ?", details: null, answerType: "single", options: [{ id: "a", label: "Oui" }], closesAt: "2099-12-20T18:00:00Z", teamName: null, ...poll }, people };
}
const renderCard = (a: ClubPollAction) => render(<ActionItem action={a} answer={jest.fn()} disabled={false} />);

beforeEach(() => jest.mocked(router.push).mockClear());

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

  describe("sondage clos avant sa date de fin", () => {
    it("badge « Clos » et « Visible jusqu'à … », ni liseré ni badge d'attente, même si `reminded`", async () => {
      await renderCard(action({}, [{ ...lina, reminded: true }], false));
      expect(screen.getByText("Clos")).toBeTruthy();
      expect(screen.getByText(/^Visible jusqu'à /)).toBeTruthy();
      expect(screen.queryByText(/^Jusqu'à /)).toBeNull();
      expect(screen.queryByText(/attend ta réponse/)).toBeNull();
      expect(JSON.stringify(screen.toJSON())).not.toContain("borderLeftWidth");
    });

    it("ouvert : liseré, « Jusqu'à … », pas de « Clos »", async () => {
      await renderCard(action({}, [lina]));
      expect(JSON.stringify(screen.toJSON())).toContain("borderLeftWidth");
      expect(screen.queryByText("Clos")).toBeNull();
      expect(screen.getByText(/^Jusqu'à /)).toBeTruthy();
    });

    it("s'ouvre toujours sur l'écran du sondage, par toute la carte", async () => {
      await renderCard(action({}, [lina, adam], false));
      const card = screen.getByRole("button");
      expect(within(card).getByText("Pour Lina et Adam")).toBeTruthy();
      fireEvent.press(card);
      expect(router.push).toHaveBeenCalledWith("/c/club-demo/sondages/p1");
    });

    it("aucune action de réponse n'est proposée", async () => {
      await renderCard(action({}, [lina], false));
      expect(screen.queryByRole("radio")).toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(screen.getAllByRole("button")).toHaveLength(1);
    });
  });

  describe("titre", () => {
    it("titre en tête, puis la question en texte secondaire (2 lignes au plus)", async () => {
      await renderCard(action({ title: "Tournoi de Noël" }, [lina]));
      expect(screen.getByText("Tournoi de Noël")).toBeTruthy();
      expect(screen.getByText("Qui vient au tournoi de Noël ?").props.numberOfLines).toBe(2);
    });
    it("sans titre : la question seule, pas répétée", async () => {
      await renderCard(action({ title: null }, [lina]));
      expect(screen.getAllByText("Qui vient au tournoi de Noël ?")).toHaveLength(1);
    });
    it("toute la carte reste cliquable, titre et question compris", async () => {
      await renderCard(action({ title: "Tournoi de Noël" }, [lina]));
      const card = screen.getAllByRole("button");
      expect(card).toHaveLength(1);
      for (const text of ["Tournoi de Noël", "Qui vient au tournoi de Noël ?"]) expect(within(card[0]!).getByText(text)).toBeTruthy();
      fireEvent.press(card[0]!);
      expect(router.push).toHaveBeenCalledWith("/c/club-demo/sondages/p1");
    });
  });

  it("toute la carte est la zone cliquable : question, « Pour … » et échéance sont dans le bouton", async () => {
    await renderCard(action({}, [lina, adam]));
    const card = screen.getAllByRole("button");
    expect(card).toHaveLength(1);
    for (const text of ["Qui vient au tournoi de Noël ?", "Pour Lina et Adam", /^Jusqu'à /]) expect(within(card[0]!).getByText(text)).toBeTruthy();
    fireEvent.press(card[0]!);
    expect(router.push).toHaveBeenCalledWith("/c/club-demo/sondages/p1");
  });

  it("sentinelle (b) : seule la carte de sondage reçoit pressArea=\"card\"", () => {
    const source = readFileSync(`${__dirname}/ActionCards.tsx`, "utf8");
    expect(source.match(/pressArea="card"/g)).toHaveLength(1);
    const pollBlock = source.slice(source.indexOf('case "CLUB_POLL"'), source.indexOf('case "LAUNDRY_DUTY"'));
    expect(pollBlock).toContain('pressArea="card"');
  });
});
