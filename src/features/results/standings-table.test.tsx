import { render, screen } from "@testing-library/react-native";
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
