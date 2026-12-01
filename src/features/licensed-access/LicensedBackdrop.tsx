import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

/**
 * Ancien flottement en boucle : retiré (direction « la feuille de match »,
 * rien ne bouge sans raison). Gardé comme simple conteneur pour ne pas
 * toucher aux écrans qui l'utilisent.
 */
export function Floating({ children, style }: { children: ReactNode; amplitude?: number; duration?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}

/** Ancien décor de fond (halos, orbes) : retiré. Le fond reste celui de l'écran. */
export function LicensedBackdrop() {
  return null;
}
