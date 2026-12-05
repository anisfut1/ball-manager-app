import { scaleWithText, spacing } from "@/design";

/** Largeurs des colonnes de chiffres du classement, en texte standard. */
export const STANDINGS_COLUMNS = { pos: 26, num: 28, diff: 38 } as const;

/** Place minimale du nom : logo de 22 + espace de 8 (arrondis à 30), plus environ 58 de texte. */
export const MIN_TEAM_WIDTH = 88;

/** Colonnes d'une ligne : rang, équipe, Pts, J, G, P, +/-. */
const GAPS = 6;

/** Largeur qui reste au logo et au nom quand tout le classement tient sur une ligne. */
export function teamColumnWidth(windowWidth: number, fontScale: number): number {
  const { pos, num, diff } = STANDINGS_COLUMNS;
  const columns = scaleWithText(pos, fontScale) + 4 * scaleWithText(num, fontScale) + scaleWithText(diff, fontScale);
  return windowWidth - 2 * spacing.gutter - 2 * spacing.md - columns - GAPS * spacing.xs;
}

/** « stacked » : le nom passe seul sur sa ligne, les chiffres sur la suivante. */
export function standingsLayout(windowWidth: number, fontScale: number): "inline" | "stacked" {
  return teamColumnWidth(windowWidth, fontScale) < MIN_TEAM_WIDTH ? "stacked" : "inline";
}
