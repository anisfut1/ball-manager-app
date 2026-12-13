import { StyleSheet } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingRoot, Screen } from "@/components/ui";
import { useRoles } from "@/features/roles/useRoles";
import { CoachGate } from "@/features/team-polls/CoachGate";
import { TeamPollForm } from "@/features/team-polls/TeamPollForm";

/** Nouveau sondage d'équipe : l'équipe courante d'abord, puis les autres équipes coachées. */
export default function NewTeamPollScreen() {
  const { teamId = "" } = useLocalSearchParams<{ teamId: string }>();
  const { roles } = useRoles();
  return (
    // Le bouton « Envoyer » reste au-dessus du clavier : la racine remonte, le défilement ne compense pas deux fois.
    <KeyboardAvoidingRoot style={styles.root}>
      <Screen automaticallyAdjustKeyboardInsets={false}>
        <Stack.Screen options={{ headerShown: true, title: "Nouveau sondage", headerBackTitle: "Sondages" }} />
        <CoachGate teamId={teamId}>
          {(team) => <TeamPollForm teamId={team.id} teams={[team, ...roles.coachTeams.filter((t) => t.id !== team.id).map(({ id, name }) => ({ id, name }))]} />}
        </CoachGate>
      </Screen>
    </KeyboardAvoidingRoot>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
