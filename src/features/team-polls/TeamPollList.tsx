import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { humanMessage } from "@/api/errors";
import { Button, CardSkeletons, EmptyState, ErrorState } from "@/components/ui";
import { spacing } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { pollsOfTeam } from "./team-poll-model";
import { teamPollsHref } from "./TeamPollsSection";
import { TeamPollRow } from "./TeamPollRow";
import { useTeamPollList } from "./useTeamPolls";

/** Liste complète des sondages d'une équipe (ouverts d'abord, puis clos récents). */
export function TeamPollList({ teamId }: { teamId: string }) {
  const { clubSlug } = useActiveClub();
  const list = useTeamPollList();
  if (list.isPending && list.fetchStatus !== "idle") return <CardSkeletons count={3} />;
  if (list.error && !list.data) return <ErrorState message={humanMessage(list.error)} onRetry={() => void list.refetch()} />;
  const polls = pollsOfTeam(list.data?.polls ?? [], teamId);
  const create = () => router.push(teamPollsHref(clubSlug, teamId, "/nouveau"));
  if (polls.length === 0) {
    return (
      <View style={styles.list}>
        <EmptyState icon="chatbubbles-outline" title="Aucun sondage pour l'instant" message="Pose une question aux joueurs de l'équipe." />
        <Button label="Créer un sondage" onPress={create} />
      </View>
    );
  }
  return (
    <View style={styles.list}>
      <Button label="Nouveau sondage" onPress={create} />
      {polls.map((p) => (
        <TeamPollRow key={p.id} poll={p} onPress={() => router.push(teamPollsHref(clubSlug, teamId, `/${p.id}`))} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.md } });
