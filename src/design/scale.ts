import { useWindowDimensions } from "react-native";
import { MAX_FONT_SCALE } from "./typography";

/** Largeur d'une colonne de texte : grandit avec le texte, jusqu'au même plafond que lui. Jamais sous la base. */
export function scaleWithText(base: number, fontScale: number): number {
  return base * Math.min(Math.max(fontScale, 1), MAX_FONT_SCALE);
}

/** `scaleWithText` à la taille de texte choisie sur l'appareil (suit ses changements). */
export function useScaleWithText(): (base: number) => number {
  const { fontScale } = useWindowDimensions();
  return (base) => scaleWithText(base, fontScale);
}
