import type { ViewStyle } from "react-native";

/** Ombres diffuses et courtes (jamais de gros halo). iOS : shadow* ; Android : elevation. */
export const shadows = {
  none: {},
  card: { shadowColor: "#18181A", shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 0 },
  raised: { shadowColor: "#18181A", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
} satisfies Record<string, ViewStyle>;
