import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui";
import { useClubAccent } from "@/design/ClubTheme";
import { useCurrentClubState } from "@/club/CurrentClubProvider";
import { useRoles } from "@/features/roles/useRoles";

/**
 * Bouton « Réservation salle » en tête de l'onglet Matchs, comme sur la page
 * Matchs du web (retour du club 2026-12-08 : « ya pas l'outil qui me génère
 * le tableau des matchs à envoyer à la mairie »). Admins du club et
 * coordinateurs. Un compte admin connecté dans l'app y accède directement
 * (2026-12-10) ; sinon l'écran demande le compte admin. Export PDF sur le site.
 */
export function VenueBookingShortcut() {
  const { session, switching } = useCurrentClubState();
  return session && !switching ? <ShortcutForStaff slug={session.clubSlug} /> : null;
}

function ShortcutForStaff({ slug }: { slug: string }) {
  const accent = useClubAccent();
  const { roles } = useRoles();
  if (!roles.isClubAdmin && !roles.canManageOfficialDerogations) return null;
  return (
    <Button
      label="Réservation salle (tableau mairie)"
      icon={<Ionicons name="calendar-number-outline" size={18} color={accent.ink} />}
      onPress={() => router.push(`/c/${slug}/admin/reservation-salle`)}
      fullWidth
    />
  );
}
