import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { colors, radius, spacing } from "@/design";
import { percent } from "./poll-model";

/**
 * Une barre par choix, en % des répondants (`answered`). Partagé entre les
 * résultats vus par les joueurs et ceux du coach : même rendu.
 */
export function PollBars({ options, answered, ofRespondents = false }: { options: readonly { id: string; label: string; count: number }[]; answered: number; /** Choix multiples : « % des répondants » (la somme peut dépasser 100). */ ofRespondents?: boolean }) {
  return (
    <>
      {options.map((o) => {
        const pct = percent(o.count, answered);
        const suffix = ofRespondents ? " des répondants" : "";
        return (
          <View key={o.id} style={styles.result} accessible accessibilityLabel={`${o.label} : ${o.count} réponses, ${pct} %${suffix}`}>
            <View style={styles.resultLine}>
              <AppText variant="callout" style={styles.flex}>
                {o.label}
              </AppText>
              <AppText variant="callout" tone="muted">{`${o.count} · ${pct} %${suffix}`}</AppText>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${pct}%` }]} />
            </View>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  result: { gap: spacing.xs },
  resultLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  track: { height: 8, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted, overflow: "hidden" },
  bar: { height: 8, borderRadius: radius.sm, backgroundColor: colors.info },
});
