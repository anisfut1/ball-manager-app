import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { TeamPollRecipient, TeamPollRecipientStatus } from "@/api/endpoints/teamPolls";
import { ApiError, humanMessage } from "@/api/errors";
import { AppText, Badge, Banner, Button, Card, CardSkeletons, EmptyState, ErrorState, ListRow, SectionHeader, SegmentedControl, Sheet } from "@/components/ui";
import { colors, spacing, TOUCH_TARGET } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { PollBars } from "@/features/polls/PollBars";
import { pollHeading } from "@/features/polls/poll-model";
import { relativeDayTime } from "@/lib/dates";
import { deadlineLabel } from "./team-poll-model";
import { canReopen } from "./reopen-model";
import { ReopenSheet } from "./ReopenSheet";
import { RemindBlock } from "./RemindBlock";
import { useCloseTeamPoll, useDeleteTeamPoll, useTeamPollList, useTeamPollRecipients, useTeamPollResults } from "./useTeamPolls";

const teamHref = (clubSlug: string, teamId: string) => `/c/${clubSlug}/equipes/${teamId}` as const;

/** Résultats d'un sondage d'équipe : chiffres, barres, destinataires, relance, clore / supprimer. */
export function TeamPollResults({ teamId, pollId }: { teamId: string; pollId: string }) {
  const { clubSlug, timezone } = useActiveClub();
  const params = useLocalSearchParams<{ sent?: string; targeted?: string; reachable?: string }>();
  const results = useTeamPollResults(pollId);
  const list = useTeamPollList();
  const [menu, setMenu] = useState(false);
  const [reopening, setReopening] = useState(false);
  const close = useCloseTeamPoll(pollId);
  const remove = useDeleteTeamPoll(pollId, () => router.replace(teamHref(clubSlug, teamId)));

  if (results.error instanceof ApiError && results.error.status === 404) {
    return (
      <View style={styles.page}>
        <EmptyState icon="help-circle-outline" title="Sondage introuvable" message="Il a peut-être été supprimé." />
        <Button label="Retour à l'équipe" variant="secondary" onPress={() => router.replace(teamHref(clubSlug, teamId))} />
      </View>
    );
  }
  if (results.isPending) return <CardSkeletons count={3} />;
  if (!results.data) return <ErrorState message={humanMessage(results.error)} onRetry={() => void results.refetch()} />;

  const data = results.data;
  const summary = list.data?.polls.find((p) => p.id === pollId);
  const { totals } = data;
  const { heading, sub } = pollHeading({ title: data.title, question: summary?.question });

  // La feuille reste ouverte pendant l'alerte (une alerte présentée au moment où la feuille se ferme peut être perdue sur iOS) ;
  // elle ne se ferme qu'au geste de confirmation.
  const confirmClose = () =>
    Alert.alert("Clore ce sondage ?", "Plus personne ne pourra répondre.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Clore",
        onPress: () => {
          setMenu(false);
          close.close();
        },
      },
    ]);
  const confirmDelete = () =>
    Alert.alert("Supprimer ce sondage ?", `Ses ${totals.answered} réponses et son historique de relances seront effacés. Cette action est irréversible.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: () => {
          setMenu(false);
          remove.remove();
        },
      },
    ]);

  return (
    <View style={styles.page}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Actions du sondage" onPress={() => setMenu(true)} hitSlop={spacing.sm} style={styles.menu}>
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.foreground} />
            </Pressable>
          ),
        }}
      />
      {params.sent === "1" ? <Banner tone="success" message={`Envoyé à ${Number(params.targeted ?? totals.targeted)} personnes (${Number(params.reachable ?? totals.reachable)} joignables)`} /> : null}
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText variant="title">{heading}</AppText>
          {sub ? (
            <AppText variant="body" tone="muted">
              {sub}
            </AppText>
          ) : null}
          <View style={styles.badges}>
            <Badge tone={data.open ? "info" : "neutral"} label={data.open ? "Ouvert" : "Clos"} />
            <AppText variant="meta" tone="muted">
              {deadlineLabel({ open: data.open, closesAt: data.closesAt, closedAt: summary?.closedAt ?? null }, timezone)}
            </AppText>
          </View>
        </View>
      </View>
      {close.error ? <Banner tone="danger" message={close.error} /> : null}
      {remove.error ? <Banner tone="danger" message={remove.error} /> : null}

      <View style={styles.stats}>
        <Stat label="Réponses" value={`${totals.answered}/${totals.targeted}`} />
        <Stat label="Sans réponse" value={String(totals.noResponse)} />
        <Stat label="Non joignables" value={String(totals.unreachableNoResponse)} />
      </View>

      {data.answerType !== "text" && data.options.length > 0 ? (
        <View style={styles.bars}>
          <SectionHeader title="Résultats" />
          <PollBars options={data.options} answered={totals.answered} ofRespondents={data.answerType === "multiple"} />
        </View>
      ) : null}

      <Recipients pollId={pollId} />
      <RemindBlock pollId={pollId} results={data} />

      <Sheet visible={menu} title="Sondage" onClose={() => setMenu(false)}>
        {data.open ? <Button label="Clore le sondage" variant="secondary" onPress={confirmClose} /> : null}
        {canReopen(data) ? (
          <Button
            label="Rouvrir le sondage"
            variant="secondary"
            onPress={() => {
              setMenu(false);
              setReopening(true);
            }}
          />
        ) : null}
        <Button label="Supprimer le sondage" variant="danger" onPress={confirmDelete} />
      </Sheet>
      {reopening ? <ReopenSheet pollId={pollId} closesAt={data.closesAt} visible onClose={() => setReopening(false)} /> : null}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.stat}>
      <AppText variant="title" accessibilityLabel={`${label} : ${value}`}>
        {value}
      </AppText>
      <AppText variant="meta" tone="muted">
        {label}
      </AppText>
    </Card>
  );
}

const TABS: { value: TeamPollRecipientStatus; label: string; empty: string }[] = [
  { value: "no_response", label: "Sans réponse", empty: "Tout le monde a répondu." },
  { value: "answered", label: "Réponses", empty: "Aucune réponse pour l'instant." },
  { value: "unreachable", label: "Non joignables", empty: "Tout le monde est joignable." },
];

function Recipients({ pollId }: { pollId: string }) {
  const { timezone } = useActiveClub();
  const [tab, setTab] = useState<TeamPollRecipientStatus>("no_response");
  const query = useTeamPollRecipients(pollId, tab);
  return (
    <View style={styles.bars}>
      <SegmentedControl value={tab} onChange={setTab} options={TABS.map(({ value, label }) => ({ value, label }))} />
      {query.isPending ? <CardSkeletons count={1} /> : null}
      {query.error && !query.data ? <ErrorState message={humanMessage(query.error)} onRetry={() => void query.refetch()} /> : null}
      {query.data && query.recipients.length === 0 ? (
        <AppText variant="callout" tone="muted">
          {TABS.find((t) => t.value === tab)?.empty}
        </AppText>
      ) : null}
      {query.recipients.length > 0 ? (
        <Card padded={false} style={styles.people}>
          {query.recipients.map((r) => (tab === "answered" ? <AnswerRow key={r.licencieId} recipient={r} tz={timezone} /> : <ListRow key={r.licencieId} title={`${r.firstName} ${r.lastName}`} />))}
        </Card>
      ) : null}
      {query.hasNextPage ? <Button label="Voir plus" variant="secondary" loading={query.isFetchingNextPage} onPress={() => void query.fetchNextPage()} /> : null}
    </View>
  );
}

/** Réponse complète (jusqu'à 1000 caractères en texte libre, visible du coach, c'est voulu) : jamais tronquée, date sur sa ligne. */
function AnswerRow({ recipient: r, tz }: { recipient: TeamPollRecipient; tz: string }) {
  const what = r.response ? (r.response.text ?? r.response.optionLabels.join(" · ")) : null;
  return (
    <View style={styles.answer}>
      <AppText variant="bodyStrong">{`${r.firstName} ${r.lastName}`}</AppText>
      {what ? <AppText variant="body">{what}</AppText> : null}
      {r.answeredAt ? (
        <AppText variant="meta" tone="muted">
          {relativeDayTime(r.answeredAt, tz).toLowerCase()}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg },
  head: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  flex: { flex: 1, gap: spacing.xs },
  badges: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  answer: { gap: 2, paddingVertical: spacing.sm },
  menu: { minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, gap: 2 },
  bars: { gap: spacing.md },
  people: { paddingHorizontal: spacing.md },
});
