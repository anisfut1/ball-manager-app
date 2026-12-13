import { router, Stack, useLocalSearchParams } from "expo-router";
import { ApiError, humanMessage } from "@/api/errors";
import { useActiveClub } from "@/auth/SessionProvider";
import { Button, CardSkeletons, EmptyState, ErrorState, Screen } from "@/components/ui";
import { PollAnswer } from "@/features/polls/PollAnswer";
import { usePoll } from "@/features/polls/usePoll";

/** Sondage (club ou équipe) : réponse du parent / joueur pour chaque personne de l'appareil. */
export default function PollScreen() {
  const { pollId = "" } = useLocalSearchParams<{ pollId: string }>();
  const club = useActiveClub();
  const poll = usePoll(pollId);
  const notFound = poll.error instanceof ApiError && poll.error.status === 404;

  return (
    <Screen
      refreshing={poll.isRefetching}
      onRefresh={() => {
        void poll.refetch();
      }}
    >
      <Stack.Screen options={{ headerShown: true, title: "Sondage", headerBackTitle: "Retour" }} />
      {poll.isPending ? <CardSkeletons count={2} /> : null}
      {notFound ? (
        <>
          <EmptyState icon="help-circle-outline" title="Sondage introuvable" message="Il a peut-être été supprimé." />
          <Button label="Retour à l'accueil" variant="secondary" onPress={() => router.replace(`/c/${club.clubSlug}`)} />
        </>
      ) : poll.error && !poll.data ? (
        <ErrorState message={humanMessage(poll.error)} onRetry={() => void poll.refetch()} />
      ) : null}
      {poll.data ? <PollAnswer detail={poll.data} /> : null}
    </Screen>
  );
}
