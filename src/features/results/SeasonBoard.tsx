import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { CountUp } from "@/components/motion";
import { colors, radius, spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { SheetBox } from "@/features/matches/MatchCard";
import { matchOutcome } from "@/features/matches/match-model";
import type { MatchListItem } from "@/api/endpoints/clubSpace";
import type { ResultGroup } from "./result-groups";

const BOARD = colors.night;
const MUTED = colors.nightMuted;
const DIM = colors.nightDim;

/** Les dernières cases V/D, de la plus ancienne à la plus récente. */
export function FormStrip({ results, limit = 5, dark = false, size = 20 }: { results: MatchListItem[]; limit?: number; dark?: boolean; size?: number }) {
  const recent = results.slice(0, limit).reverse();
  return (
    <View style={styles.strip}>
      {recent.map((m) => (
        <SheetBox key={m.id} outcome={matchOutcome(m)} dark={dark} size={size} />
      ))}
    </View>
  );
}

/** Le bilan du club sur le tableau d'affichage : V et D qui se comptent, suite des résultats, part de victoires. */
export function SeasonBoard({ groups }: { groups: ResultGroup[] }) {
  const accent = useClubAccent();
  const all = groups.flatMap((g) => g.results).sort((a, b) => (b.matchDatetime ?? "").localeCompare(a.matchDatetime ?? ""));
  const won = groups.reduce((n, g) => n + g.record.won, 0);
  const lost = groups.reduce((n, g) => n + g.record.lost, 0);
  const played = won + lost + groups.reduce((n, g) => n + g.record.draw, 0);
  if (!played) return null;
  const pct = Math.round((won / played) * 100);
  return (
    <View style={styles.board} accessibilityLabel={`Bilan du club : ${won} victoires, ${lost} défaites`}>
      <AppText variant="meta" color={MUTED}>
        Bilan du club cette saison
      </AppText>
      <View style={styles.score}>
        <CountUp value={won} variant="numeric" color="#FFFFFF" style={styles.big} />
        <AppText variant="callout" color={MUTED}>
          V
        </AppText>
        <CountUp value={lost} variant="numeric" color={MUTED} style={[styles.big, styles.gap]} />
        <AppText variant="callout" color={DIM}>
          D
        </AppText>
      </View>
      <FormStrip results={all} limit={12} dark size={22} />
      <View style={styles.row}>
        <AppText variant="meta" color={MUTED}>
          Derniers résultats
        </AppText>
        <AppText variant="meta" color="#FFFFFF">
          {pct} % <AppText variant="meta" color={MUTED}>de victoires</AppText>
        </AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: accent.accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: BOARD, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  score: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs },
  big: { fontSize: 56, lineHeight: 60 },
  gap: { marginLeft: spacing.lg },
  strip: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
});
