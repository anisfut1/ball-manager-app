import { Stack, useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/ui";
import { CoachGate } from "@/features/team-polls/CoachGate";
import { TeamPollResults } from "@/features/team-polls/TeamPollResults";

/** Résultats d'un sondage d'équipe (coach) : suivi, relance, clore, supprimer. */
export default function TeamPollResultsScreen() {
  const { teamId = "", pollId = "" } = useLocalSearchParams<{ teamId: string; pollId: string }>();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: true, title: "Résultats", headerBackTitle: "Sondages" }} />
      <CoachGate teamId={teamId}>{() => <TeamPollResults teamId={teamId} pollId={pollId} />}</CoachGate>
    </Screen>
  );
}
