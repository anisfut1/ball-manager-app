import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { teamLifeApi } from "@/api/endpoints/teamLife";
import { queryKeys } from "@/api/queryKeys";
import { useActiveClub } from "@/auth/SessionProvider";
import { useRoles } from "@/features/roles/useRoles";
import { teamDisplayName } from "@/features/team-life/web-labels";

/**
 * Équipes que l'on peut viser : l'équipe courante d'abord, puis les équipes
 * coachées ; pour un admin du club, toutes les équipes actives (même source
 * que l'écran Entraînements). Le back juge (`NOT_TEAM_COACH`).
 */
export function useManagedTeams(current: { id: string; name: string }): { id: string; name: string }[] {
  const club = useActiveClub();
  const { roles } = useRoles();
  const all = useQuery({ queryKey: queryKeys.teams(club.clubSlug), queryFn: () => teamLifeApi.teams(club.clubSlug), staleTime: 10 * 60_000, enabled: roles.isClubAdmin });
  return useMemo(() => {
    const others = roles.isClubAdmin
      ? (all.data?.teams ?? []).filter((t) => t.active).map((t) => ({ id: t.id, name: teamDisplayName(t) })).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }))
      : roles.coachTeams.map((t) => ({ id: t.id, name: t.name }));
    return [current, ...others.filter((t) => t.id !== current.id)];
  }, [current, roles.isClubAdmin, roles.coachTeams, all.data]);
}
