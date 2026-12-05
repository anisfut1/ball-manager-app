import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { PoolStandingsDto } from "@/api/endpoints/clubSpace";
import { deriveClubAccent } from "@/design/accent";
import { StandingsTable } from "./StandingsTable";

const LONG_NAME = "Union Sportive Basket de la Vallée - 2";
const row = { position: 1, outOfRanking: false, teamName: LONG_NAME, logoUrl: null, isClub: false, points: 28, played: 16, won: 14, lost: 2, draws: 0, forfeits: 0, pointsFor: 1100, pointsAgainst: 788, difference: 312 };
const POOL: PoolStandingsDto = {
  poolId: "p1",
  teamId: "t1",
  teamName: "U15F",
  categoryLabel: null,
  competitionName: null,
  poolName: "Poule A",
  updatedAt: null,
  rows: [row, { ...row, position: 2, teamName: "Club Démo", isClub: true }],
};

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }) }));
beforeEach(() => {
  mockFontScale = 1;
});

/** La ligne (conteneur mis en forme) qui contient le nom donné. */
function rowOf(teamName: string) {
  let node = screen.getByText(teamName).parent;
  while (node && StyleSheet.flatten(node.props.style)?.paddingHorizontal === undefined) node = node.parent;
  return node!;
}

describe("Classement d'une poule : contenu", () => {
  it("affiche l'en-tête et, pour chaque équipe, rang, nom et chiffres", async () => {
    await render(<StandingsTable pool={POOL} clubLogoUrl={null} />);
    for (const label of ["#", "Équipe", "Pts", "J", "G", "P", "+/-", LONG_NAME, "Club Démo"]) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getAllByText("28")).toHaveLength(2);
    expect(screen.getAllByText("+312")).toHaveLength(2);
    expect(screen.getByText(LONG_NAME).props.numberOfLines).toBe(2);
  });

  it("met en avant la ligne du club seulement", async () => {
    const { soft } = deriveClubAccent(null);
    await render(<StandingsTable pool={POOL} clubLogoUrl={null} />);
    expect(StyleSheet.flatten(rowOf("Club Démo").props.style).backgroundColor).toBe(soft);
    expect(StyleSheet.flatten(rowOf(LONG_NAME).props.style).backgroundColor).toBeUndefined();
  });
});

describe("Classement d'une poule : disposition selon la taille du texte (US-04)", () => {
  const widthOf = (text: string) => StyleSheet.flatten(screen.getAllByText(text)[0]!.props.style).width;
  /** Conteneur direct d'un texte. */
  const parentOf = (text: string) => screen.getAllByText(text)[0]!.parent!;

  it("375 en texte standard : une ligne par équipe, colonnes inchangées", async () => {
    await render(<StandingsTable pool={POOL} clubLogoUrl={null} />);
    expect(StyleSheet.flatten(rowOf(LONG_NAME).props.style).flexDirection).toBe("row");
    expect([widthOf("#"), widthOf("Pts"), widthOf("28"), widthOf("+/-"), widthOf("+312")]).toEqual([26, 28, 28, 38, 38]);
    // Chiffres et nom partagent la même ligne.
    expect(parentOf("28")).toBe(rowOf(LONG_NAME));
  });

  // À 375, le nom garde 88 jusqu'à l'échelle 207 / 176 ≈ 1,176 : 1,1 reste sur une ligne.
  it("375 en texte ×1,1 : encore une ligne, colonnes élargies avec le texte", async () => {
    mockFontScale = 1.1;
    await render(<StandingsTable pool={POOL} clubLogoUrl={null} />);
    expect(parentOf("28")).toBe(rowOf(LONG_NAME));
    expect(widthOf("+/-")).toBeCloseTo(38 * 1.1);
    expect(widthOf("+312")).toBeCloseTo(38 * 1.1);
    expect(widthOf("28")).toBeCloseTo(28 * 1.1);
    expect(widthOf("#")).toBeCloseTo(26 * 1.1);
  });

  it("375 en texte ×1,6 : nom sur sa ligne, chiffres élargis alignés à droite sur la suivante", async () => {
    mockFontScale = 1.6;
    await render(<StandingsTable pool={POOL} clubLogoUrl={null} />);
    for (const label of ["#", "Équipe", LONG_NAME, "Club Démo"]) expect(screen.getByText(label)).toBeTruthy();
    expect(within(rowOf(LONG_NAME)).getByText("1")).toBeTruthy();
    // Rang de la 2e équipe, et « 2 » défaites pour chacune.
    expect(screen.getAllByText("2")).toHaveLength(3);
    expect(screen.getAllByText("28")).toHaveLength(2);
    expect(screen.getAllByText("+312")).toHaveLength(2);
    expect(screen.getByText(LONG_NAME).props.numberOfLines).toBe(2);
    // L'en-tête et les valeurs ont les mêmes largeurs.
    expect(widthOf("#")).toBeCloseTo(41.6);
    expect(widthOf("1")).toBeCloseTo(41.6);
    expect(widthOf("Pts")).toBeCloseTo(44.8);
    expect(widthOf("28")).toBeCloseTo(44.8);
    expect(widthOf("+/-")).toBeCloseTo(60.8);
    expect(widthOf("+312")).toBeCloseTo(60.8);
    for (const figures of [parentOf("Pts"), parentOf("28")]) {
      expect(StyleSheet.flatten(figures.props.style)).toMatchObject({ flexDirection: "row", justifyContent: "flex-end" });
    }
    expect(StyleSheet.flatten(rowOf(LONG_NAME).props.style).flexDirection).toBeUndefined();
  });

  it.each([1, 1.6])("échelle %p : la mise en avant du club couvre le nom et les chiffres", async (fontScale) => {
    mockFontScale = fontScale;
    await render(<StandingsTable pool={{ ...POOL, rows: [POOL.rows[1]!] }} clubLogoUrl={null} />);
    const club = rowOf("Club Démo");
    expect(StyleSheet.flatten(club.props.style).backgroundColor).toBe(deriveClubAccent(null).soft);
    expect(within(club).getByText("Club Démo")).toBeTruthy();
    expect(within(club).getByText("+312")).toBeTruthy();
  });
});
