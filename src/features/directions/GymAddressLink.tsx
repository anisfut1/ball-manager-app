import { Alert, Platform, StyleSheet, type StyleProp, type TextStyle } from "react-native";
import { humanMessage } from "@/api/errors";
import { AppText } from "@/components/ui";
import type { TypographyVariant } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { buildDirectionsUrl, cleanAddress, type DirectionsApp } from "./build-directions-url";
import { openDirections } from "./open-directions";

const APP_LABELS: Record<DirectionsApp, string> = { apple: "Plans", google: "Google Maps", waze: "Waze" };

interface GymAddressLinkProps {
  /** Texte affiché (le lieu tel que l'écran le montre déjà). */
  label: string;
  /** Cible de l'itinéraire. */
  address: string | null | undefined;
  variant?: TypographyVariant;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/** Lieu cliquable : l'itinéraire part de l'adresse. Sans adresse : rien, l'appelant garde son rendu. */
export function GymAddressLink({ label, address, variant = "callout", style, numberOfLines }: GymAddressLinkProps) {
  const accent = useClubAccent();
  const cleaned = cleanAddress(address);
  if (!cleaned) return null;

  const apps: DirectionsApp[] = Platform.OS === "ios" ? ["apple", "google", "waze"] : ["google", "waze"];

  const open = async (app: DirectionsApp) => {
    try {
      await openDirections(buildDirectionsUrl(app, cleaned)!);
    } catch (error) {
      Alert.alert("Impossible d'ouvrir l'itinéraire", humanMessage(error));
    }
  };

  const choose = () =>
    Alert.alert("Itinéraire", cleaned, [
      ...apps.map((app) => ({ text: APP_LABELS[app], onPress: () => void open(app) })),
      { text: "Annuler", style: "cancel" as const },
    ]);

  return (
    <AppText
      variant={variant}
      color={accent.text}
      accessibilityRole="link"
      accessibilityLabel={`Itinéraire vers ${label}`}
      accessibilityHint={Platform.OS === "ios" ? "Choisir Plans, Google Maps ou Waze" : "Choisir Google Maps ou Waze"}
      onPress={choose}
      style={[styles.link, style]}
      numberOfLines={numberOfLines}
    >
      {label}
    </AppText>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: "flex-start", textDecorationLine: "underline" },
});
