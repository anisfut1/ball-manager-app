import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Banner, Button, Card } from "@/components/ui";
import { enablePush, pushPermission, type PushPermission } from "@/push/registration";

/**
 * Carte de l'accueil pour ceux qui ne reçoivent PAS les notifications :
 * permission refusée (seuls les réglages du téléphone peuvent la rétablir) ou jamais
 * accordée. La fenêtre système s'ouvre déjà d'elle-même après connexion
 * (`syncPushOnSignIn`) ; cette carte rattrape ceux qui ont dit non. Elle
 * disparaît dès que la permission est accordée, y compris au retour des
 * Réglages.
 */
export function PushInvite() {
  const { state } = useSession();
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => void pushPermission().then(setPermission).catch(() => undefined);
    refresh();
    // Retour des Réglages, ou fermeture de la fenêtre système : l'état a pu changer.
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") refresh();
    });
    return () => sub.remove();
  }, []);

  const activate = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (permission === "denied") await Linking.openSettings();
      else setPermission(await enablePush(Object.values(state.clubs)));
    } catch {
      setError("Impossible d'activer les notifications pour le moment.");
    } finally {
      setBusy(false);
    }
  }, [permission, state.clubs]);

  if (dismissed || (permission !== "denied" && permission !== "undetermined")) return null;
  const denied = permission === "denied";
  const settings = Platform.OS === "android" ? "Paramètres" : "Réglages";
  return (
    <Card>
      <AppText variant="headline">Ne manque aucune convocation</AppText>
      <AppText variant="callout" tone="muted">
        {denied
          ? `Les notifications sont coupées pour Ball Manager. Active-les dans les ${settings} pour recevoir tes convocations, rappels et changements de match.`
          : "Active les notifications pour recevoir tes convocations, rappels et changements de match."}
      </AppText>
      {error ? <Banner tone="danger" message={error} /> : null}
      <Button label={denied ? `Ouvrir les ${settings}` : "Activer les notifications"} loading={busy} onPress={() => void activate()} fullWidth />
      <Button label="Plus tard" variant="ghost" onPress={() => setDismissed(true)} />
    </Card>
  );
}
