import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import * as Application from "expo-application";
import * as WebBrowser from "expo-web-browser";
import { humanMessage } from "@/api/errors";
import { useActiveClub, useSession } from "@/auth/SessionProvider";
import { useCurrentClubState } from "@/club/CurrentClubProvider";
import { AppText, Avatar, Badge, Banner, Button, Card, ListRow, Screen, SectionHeader, type BannerTone } from "@/components/ui";
import { colors } from "@/design";
import { env } from "@/config/env";
import { thisPhone } from "@/lib/device-wording";
import { DeleteAccountSection } from "@/features/account/DeleteAccountSection";
import { AccountSection } from "@/features/accounts/AccountSection";
import { ClubHeader } from "@/features/home/ClubHeader";
import { useRoles } from "@/features/roles/useRoles";
import { useAdminSession } from "@/features/admin/useAdminSession";
import { enablePush, pushPermission, sendPushTest, type PushPermission } from "@/push/registration";

/** Libellés des rôles fusionnés : l'utilisateur voit ce qu'il peut faire, pas un « mode » à choisir. */
function roleLabels(roles: ReturnType<typeof useRoles>["roles"]): string[] {
  const labels: string[] = [];
  if (roles.memberTeams.length) labels.push("Parent / joueur");
  if (roles.isCoach) labels.push("Coach");
  if (roles.canManageTables) labels.push("Tables de marque");
  if (roles.canManageDerogations || roles.canCreateDerogations) labels.push("Dérogations");
  if (roles.isClubAdmin) labels.push("Administrateur du club");
  return labels;
}

/** Profil : identité, club actif, clubs, enfants liés, rôles, notifications, version, déconnexion. */
export default function ProfileScreen() {
  const club = useActiveClub();
  const { state, person, setActivePerson, logout } = useSession();
  const { chooseClub } = useCurrentClubState();
  const { roles } = useRoles();
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const clubs = Object.values(state.clubs);
  const labels = roleLabels(roles);
  // Administration du club : proposée aux admins (ou à qui s'y est déjà connecté) ; le serveur exige un compte administrateur.
  const admin = useAdminSession(club.clubSlug);
  const showAdmin = roles.isClubAdmin || admin.status === "signed-in";

  useEffect(() => {
    void pushPermission().then(setPermission);
  }, []);

  const activate = useCallback(async () => {
    setPushBusy(true);
    setPushError(null);
    try {
      setPermission(await enablePush(Object.values(state.clubs)));
    } catch {
      setPushError("Impossible d'activer les notifications pour le moment. Réessaie dans un instant.");
    } finally {
      setPushBusy(false);
    }
  }, [state.clubs]);

  const [test, setTest] = useState<{ busy: boolean; tone: BannerTone; message: string } | null>(null);
  /** Test : une notification vers ce téléphone seulement ; dit aussi si le serveur est prêt. */
  const sendTest = useCallback(async () => {
    const session = state.clubs[club.clubSlug];
    if (!session) return;
    setTest({ busy: true, tone: "info", message: "Envoi en cours…" });
    try {
      let result = await sendPushTest(session);
      if (result.status === "no_token") {
        // Jeton pas encore enregistré pour ce club : on le (ré)enregistre puis on réessaie une fois.
        await enablePush(Object.values(state.clubs));
        result = await sendPushTest(state.clubs[club.clubSlug] ?? session);
      }
      const android = Platform.OS === "android";
      const notConfigured = android ? "Le serveur n'est pas encore configuré pour les notifications Android" : "Le serveur n'a pas encore la clé de notifications Apple";
      const messages: Record<typeof result.status, { tone: BannerTone; message: string }> = {
        sent: { tone: "success", message: `Notification envoyée : elle doit arriver sur ${thisPhone()} dans quelques secondes.` },
        not_configured: { tone: "warning", message: `${notConfigured} : rien ne peut partir pour l'instant.` },
        no_token: { tone: "warning", message: `${android ? "Ce téléphone" : "Cet iPhone"} n'est pas encore enregistré pour les notifications. Réessaie dans un instant.` },
        failed: { tone: "danger", message: `${android ? "Google" : "Apple"} a refusé l'envoi${result.reason ? ` (${result.reason})` : ""}.` },
      };
      setTest({ busy: false, ...messages[result.status] });
    } catch (error) {
      setTest({ busy: false, tone: "danger", message: humanMessage(error) });
    }
  }, [club.clubSlug, state.clubs]);

  const confirmLogout = () =>
    Alert.alert("Se déconnecter de ce club ?", `Tu ne recevras plus les notifications de ${club.clubName} sur cet appareil.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: () => {
          // L'espace public du club reste ouvert, sans connexion.
          router.replace("/");
          void logout(club.clubSlug);
        },
      },
    ]);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ headerShown: true, title: "", headerBackTitle: "Retour", headerShadowVisible: false, headerStyle: { backgroundColor: colors.background } }} />
      <ClubHeader title="Profil" />

      {person ? (
        <Card>
          <ListRow
            title={`${person.firstName} ${person.lastName}`}
            subtitle={club.clubName}
            leading={<Avatar firstName={person.firstName} lastName={person.lastName} size={48} />}
          />
        </Card>
      ) : null}

      <AccountSection club={club} />

      {labels.length ? (
        <>
          <SectionHeader title="Mes rôles" />
          <Card>
            {labels.map((label) => (
              <Badge key={label} tone="info" label={label} />
            ))}
          </Card>
        </>
      ) : null}

      {showAdmin ? (
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <ListRow
            title="Administration du club"
            subtitle="Anomalies, gymnases, réservation salle…"
            leading={<Ionicons name="shield-checkmark-outline" size={22} color={colors.muted} />}
            trailing={<Ionicons name="chevron-forward" size={18} color={colors.subtle} />}
            onPress={() => router.push(`/c/${club.clubSlug}/admin`)}
          />
        </Card>
      ) : null}

      {club.people.length > 1 ? (
        <>
          <SectionHeader title="Enfants et proches liés" />
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            {club.people.map((p) => (
              <ListRow
                key={p.licencieId}
                title={`${p.firstName} ${p.lastName}`}
                leading={<Avatar firstName={p.firstName} lastName={p.lastName} />}
                trailing={p.licencieId === person?.licencieId ? <Ionicons name="checkmark" size={20} color={colors.success} /> : undefined}
                onPress={() => void setActivePerson(p.licencieId)}
                accessibilityHint="Choisir cette personne"
              />
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Mes clubs" />
      <Card padded={false} style={{ paddingHorizontal: 16 }}>
        {clubs.map((c) => (
          <ListRow
            key={c.clubSlug}
            title={c.clubName}
            subtitle={c.people.map((p) => p.firstName).join(", ")}
            trailing={c.clubSlug === club.clubSlug ? <Ionicons name="checkmark" size={20} color={colors.success} /> : undefined}
            onPress={() => chooseClub({ slug: c.clubSlug, name: c.clubName, accentColor: c.accentColor, timezone: c.timezone })}
          />
        ))}
        <ListRow title="Ajouter un club" leading={<Ionicons name="add-circle-outline" size={22} color={colors.muted} />} onPress={() => router.push("/bienvenue")} />
      </Card>

      <SectionHeader title="Notifications" />
      <Card>
        {permission === "granted" ? (
          <>
            <Banner tone="success" message="Notifications activées : convocations et changements de match." />
            <Button label="Envoyer une notification de test" variant="secondary" loading={test?.busy ?? false} onPress={() => void sendTest()} fullWidth />
            {test && !test.busy ? <Banner tone={test.tone} message={test.message} /> : null}
          </>
        ) : permission === "denied" ? (
          <>
            <Banner tone="warning" message={`Les notifications sont désactivées pour Ball Manager dans les ${Platform.OS === "android" ? "paramètres du téléphone" : "réglages de l'iPhone"}.`} />
            <Button label={Platform.OS === "android" ? "Ouvrir les paramètres" : "Ouvrir les réglages"} variant="secondary" onPress={() => void Linking.openSettings()} fullWidth />
          </>
        ) : permission === "unavailable" ? (
          <AppText variant="callout" tone="muted">
            Les notifications ne sont pas disponibles sur cet appareil.
          </AppText>
        ) : (
          <>
            <AppText variant="callout" tone="muted">
              Reçois tes convocations et les changements de match.
            </AppText>
            {pushError ? <Banner tone="danger" message={pushError} /> : null}
            <Button label="Activer les notifications" loading={pushBusy} onPress={() => void activate()} fullWidth />
          </>
        )}
      </Card>

      <SectionHeader title="À propos" />
      <Card padded={false} style={{ paddingHorizontal: 16 }}>
        <ListRow title="Confidentialité" onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/confidentialite`)} />
        <ListRow title="Support" onPress={() => void WebBrowser.openBrowserAsync(`${env.webUrl}/support`)} />
        <ListRow title="Version" subtitle={`${Application.nativeApplicationVersion ?? "—"} (build ${Application.nativeBuildVersion ?? "—"})`} />
      </Card>

      <Button label="Se déconnecter" variant="danger" onPress={confirmLogout} fullWidth />

      <SectionHeader title="Compte" />
      <DeleteAccountSection />
    </Screen>
  );
}
