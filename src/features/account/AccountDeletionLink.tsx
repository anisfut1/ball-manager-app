import { Pressable, StyleSheet } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { AppText } from "@/components/ui";
import { env } from "@/config/env";
import { spacing } from "@/design";

/** Lien vers la page web de suppression de compte (détail, et suppression sans session dans l'app). */
export function AccountDeletionLink({ label }: { label: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/suppression-compte`)} hitSlop={spacing.sm} style={styles.hit}>
      <AppText variant="callout" tone="muted" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minHeight: 44, justifyContent: "center", alignSelf: "center" },
  label: { textDecorationLine: "underline" },
});
