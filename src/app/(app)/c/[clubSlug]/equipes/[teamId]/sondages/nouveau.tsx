import { StyleSheet } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingRoot, Screen } from "@/components/ui";
import { CoachGate } from "@/features/team-polls/CoachGate";
import { TeamPollForm } from "@/features/team-polls/TeamPollForm";
import { useManagedTeams } from "@/features/team-polls/useManagedTeams";

/** Nouveau sondage d'équipe : l'équipe courante d'abord, puis les autres équipes gérées. */
export default function NewTeamPollScreen() {
  const { teamId = "" } = useLocalSearchParams<{ teamId: string }>();
  return (
    // Le bouton « Envoyer » reste au-dessus du clavier : la racine remonte, le défilement ne compense pas deux fois.
    <KeyboardAvoidingRoot style={styles.root}>
      <Screen automaticallyAdjustKeyboardInsets={false}>
        <Stack.Screen options={{ headerShown: true, title: "Nouveau sondage", headerBackTitle: "Sondages" }} />
        <CoachGate teamId={teamId}>
          {(team) => <FormWithTeams team={team} />}
        </CoachGate>
      </Screen>
    </KeyboardAvoidingRoot>
  );
}

function FormWithTeams({ team }: { team: { id: string; name: string } }) {
  return <TeamPollForm teamId={team.id} teams={useManagedTeams(team)} />;
}

const styles = StyleSheet.create({ root: { flex: 1 } });
