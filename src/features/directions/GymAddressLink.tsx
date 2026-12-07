import { Ionicons } from "@expo/vector-icons";
import { Alert, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { humanMessage } from "@/api/errors";
import { AppText } from "@/components/ui";
import { colors, spacing, type TypographyVariant } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { buildDirectionsUrl, cleanAddress, type DirectionsApp } from "./build-directions-url";
import { openDirections } from "./open-directions";

const APP_LABELS: Record<DirectionsApp, string> = { apple: "Plans", google: "Google Maps", waze: "Waze" };

interface GymAddressLinkProps {
  /** Texte affiché (le lieu tel que l'écran le montre déjà). */
  label: string | null | undefined;
  /** Cible de l'itinéraire. */
  address: string | null | undefined;
  variant?: TypographyVariant;
  /** Couleur du texte quand le lieu n'est pas cliquable. */
  tone?: "default" | "muted";
  /** Placement de l'ensemble épingle + texte dans l'écran. */
  style?: StyleProp<ViewStyle>;
  numberOfLines?: number;
}

function Pin({ color }: { color: string }) {
  // Décorative : jamais lue par VoiceOver ni TalkBack.
  return <Ionicons name="location-outline" size={14} color={color} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

/**
 * Lieu précédé de son épingle. Avec adresse : cliquable, l'itinéraire part de l'adresse.
 * Sans adresse : simple texte. Sans libellé ni adresse : rien, l'appelant garde son repli.
 */
export function GymAddressLink({ label, address, variant = "callout", tone = "muted", style, numberOfLines }: GymAddressLinkProps) {
  const accent = useClubAccent();
  const cleaned = cleanAddress(address);
  const text = label?.trim() ? label : cleaned;
  if (!text) return null;

  if (!cleaned) {
    return (
      <View style={[styles.row, style]}>
        <Pin color={colors.muted} />
        <AppText variant={variant} tone={tone} numberOfLines={numberOfLines} style={styles.text}>
          {text}
        </AppText>
      </View>
    );
  }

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
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Itinéraire vers ${text}`}
      accessibilityHint={Platform.OS === "ios" ? "Choisir Plans, Google Maps ou Waze" : "Choisir Google Maps ou Waze"}
      onPress={choose}
      style={({ pressed }) => [styles.row, style, pressed && styles.pressed]}
    >
      <Pin color={accent.text} />
      <AppText variant={variant} color={accent.text} numberOfLines={numberOfLines} style={[styles.text, styles.link]}>
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs, alignSelf: "flex-start" },
  // Le texte cède la place, jamais l'épingle.
  text: { flexShrink: 1 },
  link: { textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
});
