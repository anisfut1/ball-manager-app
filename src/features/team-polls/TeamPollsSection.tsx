import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { humanMessage } from "@/api/errors";
import { AppText, CardSkeletons, SectionHeader } from "@/components/ui";
import { spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { useActiveClub } from "@/auth/SessionProvider";
import { pollsOfTeam, TEAM_SECTION_MAX } from "./team-poll-model";
import { TeamPollRow } from "./TeamPollRow";
import { useTeamPollList } from "./useTeamPolls";

export const teamPollsHref = (clubSlug: string, teamId: string, rest = "") => `/c/${clubSlug}/equipes/${teamId}/sondages${rest}` as const;

/** « Sondages de l'équipe » de la page d'équipe : à n'afficher que si `canManage`. */
export function TeamPollsSection({ teamId }: { teamId: string }) {
  const { clubSlug } = useActiveClub();
  const accent = useClubAccent();
  const list = useTeamPollList();
  const polls = pollsOfTeam(list.data?.polls ?? [], teamId);
  const shown = polls.slice(0, TEAM_SECTION_MAX);
  return (
    <View style={styles.section}>
      <SectionHeader
        title="Sondages de l'équipe"
        action={
          <AppText variant="bodyStrong" color={accent.text} accessibilityRole="link" onPress={() => router.push(teamPollsHref(clubSlug, teamId, "/nouveau"))}>
            Nouveau
          </AppText>
        }
      />
      {list.isPending && list.fetchStatus !== "idle" ? <CardSkeletons count={1} /> : null}
      {list.error && !list.data ? (
        <AppText variant="meta" tone="danger">
          {humanMessage(list.error)}
        </AppText>
      ) : null}
      {list.data && shown.length === 0 ? (
        <AppText variant="meta" tone="muted">
          Aucun sondage pour l&apos;instant.
        </AppText>
      ) : null}
      {shown.map((p) => (
        <TeamPollRow key={p.id} poll={p} onPress={() => router.push(teamPollsHref(clubSlug, teamId, `/${p.id}`))} />
      ))}
      {polls.length > TEAM_SECTION_MAX ? (
        <AppText variant="bodyStrong" color={accent.text} accessibilityRole="link" onPress={() => router.push(teamPollsHref(clubSlug, teamId))} style={styles.more}>
          Tout voir →
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm }, more: { alignSelf: "flex-start" } });
