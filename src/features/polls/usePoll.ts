import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { pollsApi, type PollPublicDetailDto, type PollRespondBody } from "@/api/endpoints/polls";
import { ApiError, humanMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { useActiveClub } from "@/auth/SessionProvider";

/** Détail d'un sondage pour les personnes de l'appareil (404 si aucune n'est destinataire). */
export function usePoll(pollId: string) {
  const club = useActiveClub();
  const people = club.people.map((p) => p.licencieId);
  return useQuery({
    queryKey: [...queryKeys.poll(club.clubSlug, pollId), ...people],
    enabled: people.length > 0 && pollId.length > 0,
    queryFn: () => pollsApi.detail(club.clubSlug, people, pollId),
  });
}

/**
 * Envoi d'une réponse : pas de réponse optimiste. On attend le serveur, puis
 * le détail renvoyé remplace celui du cache et l'accueil / le planning sont
 * rechargés. Jamais de faux succès.
 */
export function useRespondPoll(pollId: string) {
  const club = useActiveClub();
  const people = club.people.map((p) => p.licencieId);
  const queryClient = useQueryClient();
  const key = [...queryKeys.poll(club.clubSlug, pollId), ...people];

  const mutation = useMutation<PollPublicDetailDto, unknown, PollRespondBody>({
    mutationFn: (body) => pollsApi.respond(club.clubSlug, people, pollId, body),
    onSuccess: (detail) => {
      queryClient.setQueryData(key, detail);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: queryKeys.actionCenterAll(club.clubSlug) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.planningAll(club.clubSlug) });
    },
    onError: (error) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      // Sondage clos entre-temps : on recharge le détail pour l'afficher en lecture seule.
      if (error instanceof ApiError && error.status === 409 && error.code === "POLL_CLOSED") void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  return { respond: mutation.mutate, pending: mutation.isPending, error: mutation.error ? humanMessage(mutation.error) : null };
}
