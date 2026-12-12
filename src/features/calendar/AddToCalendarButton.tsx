import { Ionicons } from "@expo/vector-icons";
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, View, type AlertButton } from "react-native";
import { humanMessage } from "@/api/errors";
import { AppText } from "@/components/ui";
import { spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import type { TeamCalendarLinks } from "./build-team-calendar-links";

type Entry = "apple" | "google" | "outlook" | "share";

const LABELS: Record<Entry, string> = { apple: "Apple Calendrier", google: "Google Agenda", outlook: "Outlook", share: "Partager le lien" };

/** Ordre du menu : pas d'entrée Apple hors iOS. */
function entries(): Entry[] {
  return Platform.OS === "ios" ? ["apple", "google", "outlook", "share"] : ["google", "outlook", "share"];
}

/**
 * Abonne l'agenda du téléphone aux matchs de l'équipe. Menu d'`Alert` comme l'itinéraire (GymAddressLink) :
 * le bouton ne fait qu'ouvrir des liens, aucun appel réseau.
 */
export function AddToCalendarButton({ links, teamName }: { links: TeamCalendarLinks; teamName: string }) {
  const accent = useClubAccent();
  const options = entries();

  const run = async (entry: Entry) => {
    try {
      if (entry === "share") await Share.share({ message: links.httpsUrl });
      else await Linking.openURL(entry === "apple" ? links.webcalUrl : entry === "google" ? links.googleUrl : links.outlookUrl);
    } catch (error) {
      Alert.alert("Impossible d'ajouter l'agenda", humanMessage(error));
    }
  };

  const choose = () => {
    const buttons: AlertButton[] = options.map((entry) => ({
      text: LABELS[entry],
      onPress: () => void run(entry),
    }));
    // Android n'affiche que 3 boutons : « Annuler » y cède sa place, le toucher hors du menu le ferme.
    if (Platform.OS === "ios") buttons.push({ text: "Annuler", style: "cancel" });
    Alert.alert("Ajouter à mon agenda", `Matchs de ${teamName}`, buttons, { cancelable: true });
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ajouter les matchs de ${teamName} à mon agenda`}
        accessibilityHint={Platform.OS === "ios" ? "Choisir Apple Calendrier, Google Agenda, Outlook ou partager le lien" : "Choisir Google Agenda, Outlook ou partager le lien"}
        onPress={choose}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Ionicons name="calendar-outline" size={16} color={accent.text} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <AppText variant="bodyStrong" color={accent.text}>
          Ajouter à mon agenda
        </AppText>
      </Pressable>
      <AppText variant="meta" tone="muted">
        La mise à jour peut prendre quelques heures selon votre agenda.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, marginTop: spacing.xs },
  button: { flexDirection: "row", alignItems: "center", gap: spacing.xs, alignSelf: "flex-start", minHeight: 44 },
  pressed: { opacity: 0.6 },
});
