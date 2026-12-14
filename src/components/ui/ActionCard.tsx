import { Pressable, StyleSheet, View } from "react-native";
import type { ReactNode } from "react";
import { colors, spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { AppText } from "./AppText";
import { Card } from "./Card";

/**
 * Carte de l'Action Center : « LINA · U15F » / titre / détails / réponse.
 * Le liseré d'accent signale ce qui attend une réponse.
 */
export function ActionCard({ eyebrow, title, children, pending = false, footer, onPress, titleLines, pressArea = "head" }: { eyebrow: string; title: string; titleLines?: number; children?: ReactNode; pending?: boolean; footer?: ReactNode; onPress?: () => void; /** `head` (défaut) : seul l'en-tête s'ouvre, la carte porte ses propres boutons. `card` : toute la carte s'ouvre. */ pressArea?: "head" | "card" }) {
  const accent = useClubAccent();
  const head = (
    <>
      <AppText variant="eyebrow" color={accent.text} numberOfLines={1}>
        {eyebrow}
      </AppText>
      <AppText variant="headline" numberOfLines={titleLines}>
        {title}
      </AppText>
    </>
  );
  const edge = pending && { borderLeftWidth: 3, borderLeftColor: accent.accent };
  if (onPress && pressArea === "card") {
    return (
      <Pressable accessibilityRole="button" accessibilityHint="Ouvre le détail" onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
        <Card style={[edge]}>
          <View style={styles.head}>{head}</View>
          {children}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Card>
      </Pressable>
    );
  }
  return (
    <Card style={[edge]}>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityHint="Ouvre le détail" onPress={onPress} style={({ pressed }) => [styles.head, pressed && styles.pressed]}>
          {head}
        </Pressable>
      ) : (
        <View style={styles.head}>{head}</View>
      )}
      {children}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  pressed: { opacity: 0.7 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.md },
});
