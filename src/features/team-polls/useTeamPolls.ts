import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { teamPollsApi, type CreateTeamPollBody, type TeamPollRecipientStatus, type TeamPollRemindBody } from "@/api/endpoints/teamPolls";
import { ApiError, humanMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { useActiveClub } from "@/auth/SessionProvider";

const buzz = (type: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(type).catch(() => undefined);
const isPollClosed = (error: unknown) => error instanceof ApiError && error.status === 409 && error.code === "POLL_CLOSED";

/** Personnes de l'appareil : les droits de coach sont calculés par le back à partir d'elles. */
function usePeople() {
  const club = useActiveClub();
  return { club, people: club.people.map((p) => p.licencieId) };
}

/** Sondages d'équipe que ces personnes gèrent (ouverts d'abord, puis clos depuis moins de 30 jours). */
export function useTeamPollList(enabled = true) {
  const { club, people } = usePeople();
  return useQuery({
    queryKey: [...queryKeys.teamPolls(club.clubSlug), "list", ...people],
    enabled: enabled && people.length > 0,
    queryFn: () => teamPollsApi.list(club.clubSlug, people),
  });
}

/** Création + envoi en un geste. Pas de réponse optimiste : on attend le serveur. */
export function useCreateTeamPoll(onCreated: (poll: Awaited<ReturnType<typeof teamPollsApi.create>>) => void) {
  const { club } = usePeople();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (body: CreateTeamPollBody) => teamPollsApi.create(club.clubSlug, body),
    onSuccess: (poll) => {
      buzz(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: queryKeys.teamPolls(club.clubSlug) });
      onCreated(poll);
    },
    onError: () => buzz(Haptics.NotificationFeedbackType.Error),
  });
  return { create: mutation.mutate, pending: mutation.isPending, error: mutation.error ? humanMessage(mutation.error) : null };
}

export function useTeamPollResults(pollId: string, enabled = true) {
  const { club, people } = usePeople();
  return useQuery({
    queryKey: queryKeys.teamPollResults(club.clubSlug, pollId),
    enabled: enabled && people.length > 0 && pollId.length > 0,
    queryFn: () => teamPollsApi.results(club.clubSlug, people, pollId),
  });
}

/** Destinataires d'un onglet, paginés par `nextCursor`. */
export function useTeamPollRecipients(pollId: string, status: TeamPollRecipientStatus, enabled = true) {
  const { club, people } = usePeople();
  const query = useInfiniteQuery({
    queryKey: queryKeys.teamPollRecipients(club.clubSlug, pollId, status),
    enabled: enabled && people.length > 0 && pollId.length > 0,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => teamPollsApi.recipients(club.clubSlug, people, pollId, pageParam ? { status, cursor: pageParam } : { status }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  return { ...query, recipients: query.data?.pages.flatMap((p) => p.recipients) ?? [], total: query.data?.pages[0]?.total ?? 0 };
}

/** Relance : retour haptique, rechargement des résultats. Un sondage clos entre-temps recharge aussi. */
export function useRemindTeamPoll(pollId: string) {
  const { club, people } = usePeople();
  const queryClient = useQueryClient();
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.teamPollResults(club.clubSlug, pollId) });
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.teamPolls(club.clubSlug), "list"] });
  };
  const mutation = useMutation({
    mutationFn: (body: TeamPollRemindBody) => teamPollsApi.remind(club.clubSlug, people, pollId, body),
    onSuccess: () => {
      buzz(Haptics.NotificationFeedbackType.Success);
      reload();
    },
    onError: (error) => {
      buzz(Haptics.NotificationFeedbackType.Error);
      if (isPollClosed(error)) reload();
    },
  });
  return { remind: mutation.mutateAsync };
}

export function useCloseTeamPoll(pollId: string) {
  const { club, people } = usePeople();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => teamPollsApi.close(club.clubSlug, people, pollId),
    onSuccess: () => buzz(Haptics.NotificationFeedbackType.Success),
    onError: () => buzz(Haptics.NotificationFeedbackType.Error),
    // Déjà clos (409) ou non : le serveur fait foi, on recharge.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.teamPolls(club.clubSlug) }),
  });
  return { close: mutation.mutate, pending: mutation.isPending, error: mutation.error ? humanMessage(mutation.error) : null };
}

/** Réouverture : retour haptique, rechargement des résultats et de la liste ; l'erreur reste affichée dans la feuille. */
export function useReopenTeamPoll(pollId: string, onReopened: () => void) {
  const { club, people } = usePeople();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (closesAt?: string) => teamPollsApi.reopen(club.clubSlug, people, pollId, closesAt),
    onSuccess: () => {
      buzz(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: queryKeys.teamPolls(club.clubSlug) });
      onReopened();
    },
    onError: () => buzz(Haptics.NotificationFeedbackType.Error),
  });
  return { reopen: mutation.mutate, pending: mutation.isPending, error: mutation.error ? humanMessage(mutation.error) : null, reset: mutation.reset };
}

export function useDeleteTeamPoll(pollId: string, onDeleted: () => void) {
  const { club, people } = usePeople();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => teamPollsApi.remove(club.clubSlug, people, pollId),
    onSuccess: () => {
      buzz(Haptics.NotificationFeedbackType.Success);
      queryClient.removeQueries({ queryKey: queryKeys.teamPollResults(club.clubSlug, pollId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.teamPolls(club.clubSlug) });
      onDeleted();
    },
    onError: () => buzz(Haptics.NotificationFeedbackType.Error),
  });
  return { remove: mutation.mutate, pending: mutation.isPending, error: mutation.error ? humanMessage(mutation.error) : null };
}
