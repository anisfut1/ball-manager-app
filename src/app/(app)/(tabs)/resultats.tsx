import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { clubSpaceApi } from "@/api/endpoints/clubSpace";
import { humanMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { AppText, CardSkeletons, EmptyState, ErrorState, Screen, SectionHeader } from "@/components/ui";
import { colors, radius, shadows, spacing } from "@/design";
import { Enter, PressableScale } from "@/components/motion";
import { displayName } from "@/lib/display-name";
import { FormStrip, SeasonBoard } from "@/features/results/SeasonBoard";
import { ClubHeader } from "@/features/home/ClubHeader";
import { MatchCard } from "@/features/matches/MatchCard";
import { useClubInfo } from "@/features/matches/useClubInfo";
import { StandingsTable } from "@/features/results/StandingsTable";
import { buildResultGroups, clubStandingRow, ordinal, recordLabel, type ResultGroup } from "@/features/results/result-groups";
import { currentSeasonStart } from "@/lib/season";

/** Onglet « Résultats » (public), comme la page Résultats du web : scores de la saison et classements FFBB, équipe par équipe. */
export default function ResultsScreen() {
  const club = useClubInfo();
  const [selected, setSelected] = useState<string | null>(null);
  const data = useQuery({
    queryKey: queryKeys.results(club.slug),
    queryFn: async () => {
      const now = new Date();
      const [matches, standings] = await Promise.all([clubSpaceApi.allMatches(club.slug, { from: currentSeasonStart(now).toISOString(), to: now.toISOString() }), clubSpaceApi.standings(club.slug).catch(() => [])]);
      return { matches, standings };
    },
  });
  const groups = useMemo(() => (data.data ? buildResultGroups(data.data.matches, data.data.standings, club.name) : []), [data.data, club.name]);
  const group = selected ? (groups.find((g) => g.key === selected) ?? null) : null;

  return (
    <Screen refreshing={data.isRefetching} onRefresh={() => void data.refetch()}>
      <ClubHeader title="Résultats" />
      <AppText variant="callout" tone="muted">
        Scores de la saison et classements FFBB, équipe par équipe.
      </AppText>
      {data.isPending ? <CardSkeletons count={3} /> : null}
      {data.error ? <ErrorState message={humanMessage(data.error)} onRetry={() => void data.refetch()} /> : null}
      {data.data && groups.length === 0 ? <EmptyState icon="trophy-outline" title="Aucun résultat pour l'instant" message="Les scores et classements apparaissent ici dès qu'ils sont publiés par la FFBB." /> : null}
      {groups.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipBar}>
          <Chip label="Toutes" active={!group} onPress={() => setSelected(null)} />
          {groups.map((g) => (
            <Chip key={g.key} label={g.label} active={group?.key === g.key} onPress={() => setSelected(g.key)} />
          ))}
        </ScrollView>
      ) : null}
      {group ? (
        <GroupDetail group={group} club={club} />
      ) : groups.length ? (
        <>
          <Enter>
            <SeasonBoard groups={groups} />
          </Enter>
          <View style={styles.list}>
            {groups.map((g, i) => (
              <Enter key={g.key} index={i} style={i > 0 ? styles.divider : undefined}>
                <GroupRow group={g} onPress={() => setSelected(g.key)} />
              </Enter>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} haptic style={[styles.chip, active ? styles.chipActive : null]}>
      <AppText variant="callout" color={active ? colors.surfaceRaised : colors.muted} style={active ? styles.chipTextActive : undefined}>
        {label}
      </AppText>
    </PressableScale>
  );
}

/** Une équipe : nom, rang en grand chiffre, forme en cases, dernier score. */
function GroupRow({ group, onPress }: { group: ResultGroup; onPress: () => void }) {
  const pool = group.standings[0] ?? null;
  const ours = pool ? clubStandingRow(pool) : null;
  const last = group.results[0] ?? null;
  const ourScore = last ? (last.isHome === false ? last.scoreAway : last.scoreHome) : null;
  const theirScore = last ? (last.isHome === false ? last.scoreHome : last.scoreAway) : null;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${group.label}, classement et résultats`} onPress={onPress} scaleTo={0.985} style={styles.row}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {group.label}
        </AppText>
        {group.competitionName ? (
          <AppText variant="meta" tone="muted" numberOfLines={1}>
            {group.competitionName}
          </AppText>
        ) : null}
        <View style={styles.rowMeta}>
          {group.results.length ? <FormStrip results={group.results} size={18} /> : <AppText variant="meta" tone="subtle">Pas encore de résultat</AppText>}
          {last ? (
            <AppText variant="meta" tone="muted" numberOfLines={1} style={styles.flex}>
              {ourScore}–{theirScore} {last.isHome === false ? "à" : "contre"} {displayName(last.opponentName)}
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.rank}>
        <AppText variant="numeric" style={styles.rankNumber}>
          {ours?.position != null ? ordinal(ours.position) : "–"}
        </AppText>
        {pool && ours?.position != null ? (
          <AppText variant="meta" tone="subtle">
            sur {pool.rows.length}
          </AppText>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
    </PressableScale>
  );
}

function GroupDetail({ group, club }: { group: ResultGroup; club: ReturnType<typeof useClubInfo> }) {
  return (
    <>
      {group.standings.length === 0 ? <EmptyState title="Classement pas encore disponible" message="Il apparaîtra ici à la prochaine synchronisation FFBB." /> : group.standings.map((pool) => <StandingsTable key={pool.poolId} pool={pool} clubLogoUrl={club.logoUrl} />)}
      <SectionHeader title={group.results.length ? `Derniers résultats · ${recordLabel(group.record)}` : "Derniers résultats"} />
      {group.results.length === 0 ? <EmptyState icon="trophy-outline" title="Pas encore de résultat" message="Les scores apparaissent dès qu'ils sont publiés par la FFBB." /> : null}
      {group.results.map((m) => (
        <MatchCard key={m.id} match={m} club={club} onPress={() => router.push(`/c/${club.slug}/matchs/${m.id}`)} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  chipBar: { marginHorizontal: -spacing.gutter },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  chip: { minHeight: 36, paddingVertical: spacing.xs, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  chipActive: { backgroundColor: colors.foreground, borderColor: colors.foreground },
  chipTextActive: { fontWeight: "500" },
  list: { backgroundColor: colors.surfaceRaised, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden", ...shadows.card },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  rank: { alignItems: "flex-end" },
  rankNumber: { fontSize: 26, lineHeight: 30 },
  flex: { flex: 1 },
});
