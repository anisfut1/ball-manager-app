/**
 * Tokens Ball Manager (mobile), même langage que ball-manager-web
 * (src/app/globals.css) : direction « la feuille de match ». Fond blanc
 * craie, encre, filets fins, pas de halo. Light mode uniquement en V1.
 */
export const colors = {
  background: "#F5F5F3",
  surface: "#F5F5F3",
  surfaceRaised: "#FFFFFF",
  surfaceMuted: "#EEEEEB",
  surfaceSunken: "#E8E8E4",
  foreground: "#18181A",
  muted: "#56564F",
  subtle: "#6E6E67",
  border: "rgba(24,24,26,0.08)",
  borderStrong: "rgba(24,24,26,0.14)",
  hairlineHighlight: "rgba(255,255,255,0.9)",
  success: "#16794A",
  successSoft: "#E7F2EC",
  warning: "#9A5A0A",
  warningSoft: "#F6EEE3",
  danger: "#C2331F",
  dangerSoft: "#F9EAE7",
  info: "#2C5F93",
  infoSoft: "#E9EFF6",
  overlay: "rgba(24,24,26,0.32)",
} as const;

export type ColorToken = keyof typeof colors;
