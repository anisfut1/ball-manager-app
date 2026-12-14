import type { ReactNode } from "react";
import { humanMessage } from "@/api/errors";
import { CardSkeletons, EmptyState, ErrorState } from "@/components/ui";
import { useRoles } from "@/features/roles/useRoles";
import { useTeamOverview } from "@/features/team/useTeamOverview";

/**
 * Les écrans de sondage du coach ne s'affichent que si le back dit
 * `canManage` pour cette équipe : sinon, rien n'est proposé ni appelé.
 */
export function CoachGate({ teamId, children }: { teamId: string; children: (team: { id: string; name: string }) => ReactNode }) {
  const overview = useTeamOverview(teamId);
  const { loading: rolesLoading } = useRoles();
  // Requête désactivée tant que les rôles chargent : on ne conclut pas « réservé » trop tôt (comme TeamPage).
  if (overview.isPending && (overview.fetchStatus !== "idle" || rolesLoading)) return <CardSkeletons count={2} />;
  if (overview.error) return <ErrorState title="Équipe indisponible" message={humanMessage(overview.error)} onRetry={() => void overview.refetch()} />;
  const team = overview.data?.data;
  if (!team?.canManage) return <EmptyState icon="lock-closed-outline" title="Réservé aux coachs" message="Seuls les coachs de l'équipe gèrent ses sondages." />;
  return <>{children({ id: teamId, name: team.team.name })}</>;
}
