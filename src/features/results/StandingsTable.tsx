import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PoolStandingsDto } from "@/api/endpoints/clubSpace";
import { AppText } from "@/components/ui";
import { colors, radius, scaleWithText, shadows, spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { ClubBadge } from "@/features/onboarding/ClubBadge";
import { STANDINGS_COLUMNS, standingsLayout } from "./standingsLayout";

const n = (v: number | null) => (v === null ? "—" : String(v));
const signed = (v: number | null) => (v === null ? "—" : v > 0 ? `+${v}` : String(v));

/** Classement FFBB d'une poule, comme le web : valeurs publiées par la FFBB (jamais recalculées), ligne du club mise en avant. */
export function StandingsTable({ pool, clubLogoUrl }: { pool: PoolStandingsDto; clubLogoUrl: string | null }) {
  const accent = useClubAccent();
  const { width, fontScale } = useWindowDimensions();
  // Texte agrandi et écran étroit : le nom n'aurait plus de place à côté des chiffres.
  const stacked = standingsLayout(width, fontScale) === "stacked";
  // Les colonnes ne s'élargissent que sur deux lignes : la disposition sur une ligne ne change pas.
  const column = (base: number) => (stacked ? { width: scaleWithText(base, fontScale) } : undefined);
  const updatedAt = pool.updatedAt ? new Date(pool.updatedAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }) : null;

  const headPos = (
    <AppText variant="eyebrow" tone="subtle" style={[styles.pos, column(STANDINGS_COLUMNS.pos)]}>
      #
    </AppText>
  );
  const headTeam = (
    <AppText variant="eyebrow" tone="subtle" style={styles.flex}>
      Équipe
    </AppText>
  );
  const headFigures = ["Pts", "J", "G", "P", "+/-"].map((h) => (
    <AppText key={h} variant="eyebrow" tone="subtle" style={h === "+/-" ? [styles.diff, column(STANDINGS_COLUMNS.diff)] : [styles.num, column(STANDINGS_COLUMNS.num)]}>
      {h}
    </AppText>
  ));

  return (
    <View style={styles.card} accessibilityLabel={`Classement ${pool.poolName}`}>
      <View style={styles.header}>
        <Ionicons name="podium-outline" size={18} color={accent.text} />
        <View style={styles.flex}>
          <AppText variant="headline">Classement · {pool.poolName}</AppText>
          {pool.competitionName ? (
            <AppText variant="meta" tone="muted">
              {pool.competitionName}
            </AppText>
          ) : null}
        </View>
      </View>
      {stacked ? (
        <View style={[styles.stackedRow, styles.head]}>
          <View style={styles.line}>
            {headPos}
            {headTeam}
          </View>
          <View style={styles.figures}>{headFigures}</View>
        </View>
      ) : (
        <View style={[styles.row, styles.head]}>
          {headPos}
          {headTeam}
          {headFigures}
        </View>
      )}
      {pool.rows.map((row, i) => {
        const key = `${row.teamName}-${i}`;
        const highlight = [i > 0 && styles.sep, row.isClub && { backgroundColor: accent.soft }];
        const num = [styles.num, column(STANDINGS_COLUMNS.num)];
        const pos = (
          <AppText variant="callout" style={[styles.pos, column(STANDINGS_COLUMNS.pos), row.isClub && { color: accent.text, fontWeight: "600" }]}>
            {row.outOfRanking ? "HC" : n(row.position)}
          </AppText>
        );
        const team = (
          <View style={[styles.flex, styles.team]}>
            <ClubBadge name={row.teamName} logoUrl={row.isClub ? (clubLogoUrl ?? row.logoUrl) : row.logoUrl} accentColor={row.isClub ? undefined : "#807E76"} size={22} />
            <AppText variant={row.isClub ? "bodyStrong" : "callout"} numberOfLines={2} style={styles.flex}>
              {row.teamName}
            </AppText>
          </View>
        );
        const figures = (
          <>
            <AppText variant="bodyStrong" style={num}>
              {n(row.points)}
            </AppText>
            <AppText variant="callout" tone="muted" style={num}>
              {n(row.played)}
            </AppText>
            <AppText variant="callout" tone="muted" style={num}>
              {n(row.won)}
            </AppText>
            <AppText variant="callout" tone="muted" style={num}>
              {n(row.lost)}
            </AppText>
            <AppText variant="callout" tone="muted" style={[styles.diff, column(STANDINGS_COLUMNS.diff)]}>
              {signed(row.difference)}
            </AppText>
          </>
        );
        return stacked ? (
          <View key={key} style={[styles.stackedRow, highlight]}>
            <View style={styles.line}>
              {pos}
              {team}
            </View>
            <View style={styles.figures}>{figures}</View>
          </View>
        ) : (
          <View key={key} style={[styles.row, highlight]}>
            {pos}
            {team}
            {figures}
          </View>
        );
      })}
      <AppText variant="meta" tone="subtle" style={styles.footer}>
        Classement FFBB{updatedAt ? ` · mis à jour le ${updatedAt}` : ""}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden", ...shadows.card },
  header: { flexDirection: "row", gap: spacing.sm, padding: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  stackedRow: { gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  line: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  figures: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.xs },
  head: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pos: { width: STANDINGS_COLUMNS.pos, textAlign: "center", fontVariant: ["tabular-nums"] },
  team: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  num: { width: STANDINGS_COLUMNS.num, textAlign: "right", fontVariant: ["tabular-nums"] },
  diff: { width: STANDINGS_COLUMNS.diff, textAlign: "right", fontVariant: ["tabular-nums"] },
  footer: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
