import { standingsLayout, teamColumnWidth } from "./standingsLayout";

describe("teamColumnWidth", () => {
  it.each([
    [375, 1, 119],
    [375, 1.6, 13.4],
  ])("écran %p à l'échelle %p : %p pour le nom", (width, fontScale, expected) => {
    expect(teamColumnWidth(width, fontScale)).toBeCloseTo(expected);
  });
});

describe("standingsLayout", () => {
  it.each([
    [375, 1, "inline"],
    [375, 1.6, "stacked"],
    [430, 1, "inline"],
    [375, 3, "stacked"],
  ] as const)("écran %p à l'échelle %p : %p", (width, fontScale, expected) => {
    expect(standingsLayout(width, fontScale)).toBe(expected);
  });

  // Largeur d'écran qui laisse exactement 88 au nom en texte standard : 88 + 256 de marges, colonnes et espacements.
  it("reste sur une ligne au seuil exact, passe sur deux juste en dessous", () => {
    expect(teamColumnWidth(344, 1)).toBe(88);
    expect(standingsLayout(344, 1)).toBe("inline");
    expect(standingsLayout(343, 1)).toBe("stacked");
  });
});
