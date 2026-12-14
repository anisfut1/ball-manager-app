import { Stack, useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/ui";
import { CoachGate } from "@/features/team-polls/CoachGate";
import { TeamPollList } from "@/features/team-polls/TeamPollList";

/** Tous les sondages de l'équipe (coach). */
export default function TeamPollsScreen() {
  const { teamId = "" } = useLocalSearchParams<{ teamId: string }>();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: true, title: "Sondages", headerBackTitle: "Équipe" }} />
      <CoachGate teamId={teamId}>{() => <TeamPollList teamId={teamId} />}</CoachGate>
    </Screen>
  );
}
