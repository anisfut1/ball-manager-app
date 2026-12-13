import { useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clubSpaceApi, type HomeRelation, type MatchListItem, type PublicHomeDto } from "@/api/endpoints/clubSpace";
import { TABLE_ROLES } from "@/api/endpoints/tables";
import { humanMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Badge, Banner, Button, Card, CardSkeletons, EmptyState, ErrorState, ListRow, Screen, SectionHeader, Sheet } from "@/components/ui";
import { colors, radius, shadows, spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { ActionItem } from "@/features/home/ActionCards";
import { ClubHeader } from "@/features/home/ClubHeader";
import { CoachChecklist } from "@/features/home/CoachChecklist";
import { LicensedSearchCard } from "@/features/licensed-access/LicensedSearchCard";
import { PushInvite } from "@/features/home/PushInvite";
import { actionKey, isPending, sortActions } from "@/features/home/action-center-model";
import { buildAgenda, type AgendaItem } from "@/features/home/agenda";
import { useActionCenter, useAnswer } from "@/features/home/useActionCenter";
import { DayGroups } from "@/features/matches/DayGroups";
import { MatchCard, SheetBox } from "@/features/matches/MatchCard";
import { MatchTicket } from "@/features/matches/MatchTicket";
import { CountUp, Enter, PressableScale } from "@/components/motion";
import { displayName } from "@/lib/display-name";
import { groupByDay, MATCH_TZ, matchOutcome } from "@/features/matches/match-model";
import { useClubInfo } from "@/features/matches/useClubInfo";
import { formatShortDay, formatTime } from "@/lib/dates";
import { useCurrentClubState } from "@/club/CurrentClubProvider";
import { LicensedGateScreen } from "@/features/licensed-access/LicensedGateScreen";

const RELATION_LABEL: Record<HomeRelation, string> = { COACH: "Tu coaches", PLAYER: "Ton équipe" };

/** Réservé aux licenciés : la porte d'accès tant que personne n'est reconnu pour ce club (comme le web). */
export default function HomeScreen() {
  const { session, switching } = useCurrentClubState();
  return session ? <MemberHome /> : switching ? null : <LicensedGateScreen module="home" />;
}

/**
 * Accueil, même structure que l'accueil du web (PublicHomeApp) : « Bonjour »,
 * équipes et rôles, ce qu'il y a à faire (réponse en un geste), tables de
 * marque, derniers résultats, puis l'agenda. Données réelles uniquement.
 */
function MemberHome() {
  const { person } = useSession();
  const club = useClubInfo();
  const accent = useClubAccent();
  const as = person?.licencieId ?? "";
  const { query: center } = useActionCenter();
  const { answer, pending, error: answerError, clearError } = useAnswer();
  const [addingPerson, setAddingPerson] = useState(false);
  const queryClient = useQueryClient();
  const home = useQuery({ queryKey: queryKeys.home(club.slug, as), queryFn: () => clubSpaceApi.home(club.slug, as), enabled: !!as });
  // Tables tenues cette saison (classement public) : bloc secondaire, une panne n'empêche pas l'accueil.
  const board = useQuery({ queryKey: queryKeys.tableLeaderboard(club.slug), queryFn: () => clubSpaceApi.tableLeaderboard(club.slug), staleTime: 10 * 60_000 });
  const tablesDone = board.data ? (board.data.entries.find((e) => e.licencie.id === as)?.done ?? 0) : null;

  const actions = useMemo(() => sortActions(center.data?.actions ?? []), [center.data]);
  const todo = actions.filter((a) => isPending(a)).length;
  const agenda = useMemo(() => (home.data ? buildAgenda(home.data, center.data) : []), [home.data, center.data]);
  const severalPeople = (center.data?.people.length ?? 0) > 1;
  const base = `/c/${club.slug}`;

  const refreshing = home.isRefetching || center.isRefetching;
  const refresh = () => {
    void home.refetch();
    void center.refetch();
    void board.refetch();
    void queryClient.invalidateQueries({ queryKey: queryKeys.coachChecklist(club.slug, as) });
  };

  const data = home.data;
  const coachTeams = data?.teams.filter((t) => t.relation === "COACH") ?? [];
  const playerTeams = data?.teams.filter((t) => t.relation === "PLAYER") ?? [];
  const myTeams = [...coachTeams.map((t) => ({ ...t, coach: true })), ...playerTeams.map((t) => ({ ...t, coach: false }))].filter((t, i, all) => all.findIndex((o) => o.id === t.id) === i);
  const nowIso = new Date().toISOString();
  const nextMatch = agenda.map((item) => (item.kind === "MATCH" ? item.entry.match : null)).find((m) => m && m.scoreHome === null && (m.matchDatetime ?? "") >= nowIso) ?? null;
  const roleLine = [...playerTeams.map((t) => `joue en ${t.name}`), ...coachTeams.map((t) => `coach ${t.name}`), data?.roles.coordinator ? "coordinateur" : null, data?.roles.admin ? "admin" : null].filter(Boolean);
  const shortcuts: { label: string; hint?: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }[] = data
    ? [
        ...myTeams.slice(1).map((t) => ({ label: `${t.coach ? "Fiche équipe" : "Mon équipe"} ${t.name}`, icon: "people-outline" as const, onPress: () => router.push(`${base}/equipes/${t.id}`) })),
        ...(data.roles.coach || data.roles.admin ? [{ label: "Entraînements", hint: "Présences et séances", icon: "barbell-outline" as const, onPress: () => router.push(`${base}/entrainements`) }] : []),
        ...(data.roles.coach ? [{ label: "Demander une dérogation", icon: "calendar-outline" as const, onPress: () => router.push(`${base}/derogations/nouvelle`) }] : []),
        ...(data.roles.coach || data.roles.coordinator || data.roles.admin ? [{ label: "Dérogations", hint: "Suivi des demandes", icon: "time-outline" as const, onPress: () => router.push(`${base}/derogations`) }] : []),
      ]
    : [];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ClubHeader title="Ta semaine au club" />
      {home.isPending ? <CardSkeletons count={3} /> : null}
      {home.error && !data ? <ErrorState title="Accueil indisponible" message={humanMessage(home.error)} onRetry={refresh} /> : null}

      {data ? (
        <>
          <AppText variant="callout" tone="muted">
            <AppText variant="callout" style={styles.strong}>
              {data.licencie.firstName} {data.licencie.lastName}
            </AppText>
            {roleLine.length ? `, ${roleLine.join(", ")}` : ""}
          </AppText>
          {nextMatch ? (
            <Enter>
              <MatchTicket match={nextMatch} club={club} onPress={() => router.push(`${base}/matchs/${nextMatch.id}`)} />
            </Enter>
          ) : null}
          <View style={styles.actionsRow}>
            {myTeams[0] ? (
              <Button
                label={`${myTeams[0].coach ? "Fiche équipe" : "Mon équipe"} ${myTeams[0].name}`}
                icon={<Ionicons name="people" size={18} color={accent.ink} />}
                onPress={() => router.push(`${base}/equipes/${myTeams[0].id}`)}
                style={styles.flex}
              />
            ) : null}
            <Button label="Planning" variant="secondary" icon={<Ionicons name="calendar-outline" size={18} color={colors.foreground} />} onPress={() => router.push("/planning")} style={myTeams[0] ? undefined : styles.flex} />
          </View>
          {shortcuts.length ? (
            <Card padded={false} style={styles.list}>
              {shortcuts.map((item, i) => (
                <View key={item.label} style={[styles.shortcut, i > 0 && styles.divider]}>
                  <ListRow title={item.label} subtitle={item.hint} leading={<Ionicons name={item.icon} size={18} color={colors.subtle} />} onPress={item.onPress} />
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <PushInvite />

      {/* Checklist hebdomadaire des coachs (demande du club, 2026-11-30). */}
      <CoachChecklist clubSlug={club.slug} as={as} />

      {answerError ? <Banner tone="danger" message={answerError} /> : null}
      {center.data ? (
        <>
          <SectionHeader title={todo > 0 ? `À faire · ${todo}` : "À faire"} />
          {center.data.canAddRelative ? <Button label="Ajouter un enfant" variant="ghost" icon={<Ionicons name="person-add-outline" size={18} color={colors.foreground} />} onPress={() => setAddingPerson(true)} style={styles.start} /> : null}
          {actions.length === 0 ? <EmptyState title="Rien à faire pour l'instant" message="Les réponses attendues (entraînements, matchs, convocations) apparaîtront ici." /> : null}
          {actions.map((a) => (
            <ActionItem
              key={actionKey(a)}
              action={a}
              disabled={pending}
              answer={(x) => {
                clearError();
                answer(x);
              }}
            />
          ))}
        </>
      ) : null}

      {data && data.teams.length === 0 ? (
        <Banner tone="info" message={`Aucune équipe n'est encore associée à ton profil. Un responsable du club peut t'ajouter à ton équipe ${data.roles.coach ? "ou à celles que tu coaches " : ""}depuis la liste des joueurs.`} />
      ) : null}

      {data ? (
        <>
          <SectionHeader title="Mes tables de marque" />
          <TablesSummary home={data} tablesDone={tablesDone} onPress={() => router.push("/tables")} />

          <SectionHeader title="Derniers résultats" />
          {data.recentResults.length === 0 ? (
            <EmptyState icon="trophy-outline" title="Pas encore de résultat" message="Les scores de tes équipes apparaissent ici dès leur publication." />
          ) : (
            <Card padded={false} style={styles.list}>
              {data.recentResults.map(({ match }, i) => (
                <Enter key={match.id} index={i} style={i > 0 ? styles.divider : undefined}>
                  <ResultRow match={match} club={club} onPress={() => router.push(`${base}/matchs/${match.id}`)} />
                </Enter>
              ))}
            </Card>
          )}

          <SectionHeader title="Mon agenda" />
          {agenda.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="Rien de prévu"
              message={data.teams.length ? "Les prochains matchs (publiés par la FFBB) et les entraînements de tes équipes apparaîtront ici." : "Ton agenda s'affichera dès qu'une équipe sera associée à ton profil."}
            />
          ) : (
            <DayGroups
              groups={groupByDay(nextMatch ? agenda.filter((item) => !(item.kind === "MATCH" && item.entry.match.id === nextMatch.id)) : agenda, (item) => item.at, club.timezone)}
              itemKey={(item) => item.key}
              unit="rendez-vous"
              render={(item) => <AgendaEntry item={item} home={data} severalPeople={severalPeople} club={club} base={base} />}
            />
          )}
        </>
      ) : null}
      <Sheet visible={addingPerson} title="Ajouter un enfant" onClose={() => setAddingPerson(false)}>
        <AppText variant="callout" tone="muted">
          Un parent avec plusieurs enfants au club : retrouve le nom de l&apos;autre enfant et ouvre son lien sur ce téléphone. Les entraînements de chacun s&apos;afficheront ensemble ici.
        </AppText>
        <LicensedSearchCard clubSlug={club.slug} variant="bare" />
      </Sheet>
      {center.data?.invalidTokenIndexes.length ? (
        <AppText variant="meta" tone="subtle">
          Une personne de cet appareil n&apos;est plus accessible (lien renouvelé par le club).
        </AppText>
      ) : null}
    </Screen>
  );
}

function TablesSummary({ home, tablesDone, onPress }: { home: PublicHomeDto; tablesDone: number | null; onPress: () => void }) {
  const accent = useClubAccent();
  const planned = home.tableDuties.length;
  return (
    <>
      <PressableScale accessibilityRole="button" accessibilityLabel={tablesDone === null ? "Tables de marque" : `${tablesDone} tables tenues cette saison`} onPress={onPress} style={styles.tableCard}>
        <View style={styles.flex}>
          {tablesDone === null ? <AppText variant="numeric" style={styles.bigNumber}>–</AppText> : <CountUp value={tablesDone} variant="numeric" style={styles.bigNumber} />}
          <AppText variant="meta" tone="muted">
            table{(tablesDone ?? 0) > 1 ? "s" : ""} tenue{(tablesDone ?? 0) > 1 ? "s" : ""} cette saison
          </AppText>
        </View>
        <View style={styles.tableCta}>
          <AppText variant="meta" style={{ color: accent.text }}>
            {planned ? `${planned} prévue${planned > 1 ? "s" : ""}` : "Se positionner"}
          </AppText>
          <Ionicons name="arrow-forward" size={16} color={accent.text} />
        </View>
      </PressableScale>
      {home.tableDuties.map((d) => (
        <Card key={`${d.matchId}-${d.role}`} style={styles.duty}>
          <View style={styles.dutyIcon}>
            <Ionicons name="clipboard" size={16} color={colors.success} />
          </View>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">{TABLE_ROLES.find((r) => r.role === d.role)?.label ?? d.role}</AppText>
            <AppText variant="meta" tone="muted" numberOfLines={1}>
              {[d.matchDatetime ? `${formatShortDay(d.matchDatetime, MATCH_TZ)} · ${formatTime(d.matchDatetime, MATCH_TZ)}` : "Date à confirmer", d.teamName, d.opponentName ? `contre ${displayName(d.opponentName)}` : null].filter(Boolean).join(" · ")}
            </AppText>
          </View>
        </Card>
      ))}
    </>
  );
}

function AgendaEntry({ item, home, severalPeople, club, base }: { item: AgendaItem; home: PublicHomeDto; severalPeople: boolean; club: ReturnType<typeof useClubInfo>; base: string }) {
  const relations = item.kind === "MATCH" ? item.entry.relations : item.relations;
  const forNames = item.kind === "EVENT" && severalPeople ? item.forFirstNames : [];
  const showBadges = home.teams.length > 1 || severalPeople || relations.includes("COACH");
  const badges: ReactNode = showBadges ? (
    <View style={styles.badges}>
      {relations.map((r) => (
        <Badge key={r} tone={r === "COACH" ? "info" : "neutral"} label={RELATION_LABEL[r]} />
      ))}
      {forNames.length ? <Badge label={forNames.join(", ")} /> : null}
    </View>
  ) : null;

  if (item.kind === "MATCH") {
    const { match } = item.entry;
    return (
      <View style={styles.entry}>
        {badges}
        <MatchCard match={match} club={club} onPress={() => router.push(`${base}/matchs/${match.id}`)} />
      </View>
    );
  }
  const e = item.event;
  const href = e.kind === "MATCH" ? `${base}/matchs/${e.id}` : `${base}/entrainements/${e.id}`;
  return (
    <View style={styles.entry}>
      {badges}
      <Pressable accessibilityRole="button" onPress={() => router.push(href)} style={({ pressed }) => [styles.event, pressed && styles.pressed]}>
        <AppText variant="numeric" style={styles.eventTime}>
          {formatTime(e.startsAt, club.timezone)}
        </AppText>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {e.title}
          </AppText>
          {e.location ? (
            <AppText variant="meta" tone="muted" numberOfLines={1}>
              {e.location}
            </AppText>
          ) : null}
        </View>
        {e.status === "cancelled" ? <Badge tone="danger" label="Annulé" /> : e.status === "postponed" ? <Badge tone="warning" label="Reporté" /> : <Ionicons name={e.kind === "MATCH" ? "basketball-outline" : "fitness-outline"} size={20} color={colors.subtle} />}
      </Pressable>
    </View>
  );
}

/** Une ligne de résultat : case V/D, équipe, adversaire, score du club d'abord. */
function ResultRow({ match, club, onPress }: { match: MatchListItem; club: { name: string }; onPress: () => void }) {
  const outcome = matchOutcome(match);
  const ours = match.isHome === false ? match.scoreAway : match.scoreHome;
  const theirs = match.isHome === false ? match.scoreHome : match.scoreAway;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${match.teamName ?? club.name} ${ours} à ${theirs} contre ${displayName(match.opponentName)}`} onPress={onPress} scaleTo={0.985} style={styles.resultRow}>
      <SheetBox outcome={outcome} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {match.teamName ?? club.name}
        </AppText>
        <AppText variant="meta" tone="muted" numberOfLines={1}>
          {match.isHome === false ? "à " : "contre "}
          {displayName(match.opponentName)}
        </AppText>
      </View>
      <AppText variant="numeric">
        {ours}–{theirs}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  strong: { color: colors.foreground, fontWeight: "500" },
  actionsRow: { flexDirection: "row", gap: spacing.sm },
  list: { overflow: "hidden" },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  shortcut: { paddingHorizontal: spacing.lg },
  resultRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  bigNumber: { fontSize: 44, lineHeight: 48 },
  tableCta: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  start: { alignSelf: "flex-start" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  actions: { gap: spacing.sm },
  pressed: { opacity: 0.85 },
  flex: { flex: 1 },
  tableCard: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadows.card },
  tableIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  duty: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, padding: spacing.md },
  dutyIcon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", backgroundColor: colors.successSoft },
  entry: { gap: spacing.sm },
  event: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadows.card },
  eventTime: { minWidth: 56, fontSize: 18 },
});
