import { Easing } from "react-native";

/** Une courbe (cubic-bezier(0.22, 1, 0.36, 1)) et trois durées : retour, survol, entrée. */
export const motion = { fast: 120, base: 160, slow: 320 } as const;

/** La courbe de sortie commune à toutes les animations. */
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
