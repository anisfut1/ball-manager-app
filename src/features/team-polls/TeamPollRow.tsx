import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { TeamPollSummary } from "@/api/endpoints/teamPolls";
import { AppText, Badge, Card } from "@/components/ui";
import { colors, spacing, TOUCH_TARGET } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { deadlineLabel } from "./team-poll-model";

/** Ligne de sondage : question sur 2 lignes, état, réponses, échéance. */
export function TeamPollRow({ poll, onPress }: { poll: TeamPollSummary; onPress: () => void }) {
  const { timezone } = useActiveClub();
  const state = poll.open ? "Ouvert" : "Clos";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${poll.question}, ${state}`} onPress={onPress} style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
      <Card style={styles.card}>
        <View style={styles.top}>
          <AppText variant="bodyStrong" numberOfLines={2} style={styles.flex}>
            {poll.question}
          </AppText>
          <Badge tone={poll.open ? "info" : "neutral"} label={state} />
        </View>
        <View style={styles.meta}>
          <View style={styles.flex}>
            <AppText variant="meta" tone="muted">{`${poll.answered}/${poll.targeted} réponses`}</AppText>
            <AppText variant="meta" tone="muted">
              {deadlineLabel(poll, timezone)}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.subtle} />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { minHeight: TOUCH_TARGET },
  pressed: { opacity: 0.7 },
  card: { gap: spacing.sm },
  top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  flex: { flex: 1 },
});
