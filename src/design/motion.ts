import { Easing } from "react-native";

/** Durées des changements de couleur et d'opacité : retour, survol, entrée. */
export const motion = { fast: 120, base: 180, slow: 320 } as const;

/** La courbe de sortie pour ce qui ne bouge pas (couleur, opacité). */
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * Ressorts (refonte v3) : tout ce qui se déplace ou change d'échelle rebondit
 * légèrement. `enter` pour les entrées en cascade, `press` pour le retour
 * d'un bouton relâché.
 */
export const springs = {
  enter: { damping: 13, stiffness: 150, mass: 0.9 },
  press: { damping: 9, stiffness: 260, mass: 0.7 },
} as const;
