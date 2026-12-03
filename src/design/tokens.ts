/**
 * Tokens Ball Manager (mobile), même langage que ball-manager-web
 * (src/app/globals.css) : direction « le tableau d'affichage » (refonte v3).
 * Blanc froid, encre bleu nuit, blocs nuit pour les moments forts.
 * Light mode uniquement en V1.
 */
export const colors = {
  background: "#F3F4F7",
  surface: "#F3F4F7",
  surfaceRaised: "#FFFFFF",
  surfaceMuted: "#ECEEF2",
  surfaceSunken: "#E3E6EC",
  foreground: "#0B1220",
  muted: "#4D5666",
  subtle: "#677080",
  border: "rgba(11,18,32,0.09)",
  borderStrong: "rgba(11,18,32,0.16)",
  hairlineHighlight: "rgba(255,255,255,0.9)",
  success: "#16794A",
  successSoft: "#E7F2EC",
  warning: "#9A5A0A",
  warningSoft: "#F6EEE3",
  danger: "#C2331F",
  dangerSoft: "#F9EAE7",
  info: "#2C5F93",
  infoSoft: "#E9EFF6",
  /** Nuit : tableau d'affichage, prochain match, podium */
  night: "#0A1022",
  nightRaised: "#141C33",
  nightLine: "#232C47",
  nightMuted: "#9AA6C1",
  nightDim: "#6F7B98",
  overlay: "rgba(10,16,34,0.5)",
} as const;

export type ColorToken = keyof typeof colors;
