import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Banner, Button, Card, Sheet } from "@/components/ui";
import { humanMessage } from "@/api/errors";
import { spacing } from "@/design";
import { thisPhone } from "@/lib/device-wording";
import { AccountDeletionLink } from "./AccountDeletionLink";

/** Ce que fait réellement la suppression, selon la connexion du club (ball-manager-back : `DELETE …/account` ou `…/auth/me`). */
const ADMIN_REFUSED_MESSAGE = "Tu es administrateur d'un club : demande à un autre administrateur de te retirer ce rôle, ou écris à contact@ball-manager.fr.";

const accountText = (phone: string) => ({
  intro: `Cette action est définitive. Ton compte sera supprimé sur ${phone} et sur tous tes autres appareils.`,
  removed: ["Ton compte, avec ton e-mail de connexion et ton mot de passe", "Tes rattachements aux licenciés, dans tous tes clubs", "Les rôles de ton compte dans les clubs", "Les jetons de notification de ton compte"],
  kept: ["La fiche licencié, gérée par le club, avec l'e-mail, le téléphone et la photo qu'elle contient", "Les liens personnels envoyés par le club"],
  note: "Pour faire effacer cet e-mail, ce téléphone et cette photo, écris-nous : voir le détail sur le site.",
  warning: null,
});
const linkText = (phone: string) => ({
  intro: `Cette action est définitive. Ton accès sera supprimé sur ${phone} et sur tous tes autres appareils.`,
  removed: [`Ton accès par lien personnel, sur ${phone} et sur tous tes autres appareils (et sur le web)`, "Ton e-mail, ton téléphone et ta photo", "Tes rôles dans le club (coach, administrateur, coordinateur des dérogations)"],
  kept: ["La fiche sportive gérée par le club", "Ton nom et ton numéro de licence, pour les feuilles de match et les historiques", "Un compte e-mail et mot de passe, s'il en existe un : il garde son accès"],
  note: null,
  warning: "Si un autre parent a accès à ces enfants avec le même lien, son accès sera aussi coupé.",
});

function Lines({ title, lines, note, testID }: { title: string; lines: string[]; note?: string | null; testID: string }) {
  return (
    <View testID={testID} style={styles.lines}>
      <AppText variant="headline" accessibilityRole="header">
        {title}
      </AppText>
      {lines.map((line) => (
        <AppText key={line} variant="callout">{`• ${line}`}</AppText>
      ))}
      {note ? <AppText variant="callout">{note}</AppText> : null}
    </View>
  );
}

/**
 * « Supprimer mon compte » (guideline Apple 5.1.1(v)) : bouton du profil + confirmation.
 * Supprime le compte ou l'accès pour TOUS les clubs de l'appareil, un club après l'autre.
 */
export function DeleteAccountSection() {
  const { state, deleteAccount } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ clubName: string; expired: boolean }[]>([]);
  const [adminRefused, setAdminRefused] = useState(false);
  const [unexpected, setUnexpected] = useState<string | null>(null);
  const running = useRef(false);
  const clubs = Object.values(state.clubs);
  const groups = [
    { id: "account", title: "Avec ton compte", clubs: clubs.filter((c) => c.account), text: accountText(thisPhone()) },
    { id: "link", title: "Avec un lien personnel", clubs: clubs.filter((c) => !c.account), text: linkText(thisPhone()) },
  ].filter((g) => g.clubs.length > 0);
  const mixed = groups.length > 1;
  const namesOf = (expired: boolean) => failed.filter((f) => f.expired === expired).map((f) => f.clubName).join(", ");
  const expiredNames = namesOf(true);
  const failedNames = namesOf(false);

  const confirm = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed([]);
    setAdminRefused(false);
    setUnexpected(null);
    try {
      const outcome = await deleteAccount();
      setAdminRefused(outcome.adminRefused);
      setFailed(outcome.failed);
      if (!outcome.adminRefused && outcome.failed.length === 0) setOpen(false);
    } catch (error) {
      setUnexpected(humanMessage(error));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [deleteAccount]);

  return (
    <>
      <Button label="Supprimer mon compte" variant="danger" onPress={() => setOpen(true)} fullWidth accessibilityHint="Ouvre une confirmation avant toute suppression" />
      <Sheet visible={open} title="Supprimer mon compte" onClose={() => (busy ? undefined : setOpen(false))} focusTitle>
        {mixed ? null : groups.map((g) => (
          <AppText key={g.id} variant="body">
            {g.text.intro}
          </AppText>
        ))}

        <AppText variant="headline" accessibilityRole="header">
          Profils concernés
        </AppText>
        <Card>
          {clubs.map((c) => (
            <View key={c.clubSlug}>
              <AppText variant="bodyStrong">{c.clubName}</AppText>
              {c.people.map((p) => (
                <AppText key={p.licencieId} variant="callout" tone="muted">
                  {p.firstName}
                </AppText>
              ))}
            </View>
          ))}
        </Card>

        {groups.map((g) => (
          <View key={g.id} style={styles.group}>
            {mixed ? (
              <>
                <AppText variant="title" accessibilityRole="header">{`${g.title} : ${g.clubs.map((c) => c.clubName).join(", ")}`}</AppText>
                <AppText variant="body">{g.text.intro}</AppText>
              </>
            ) : null}
            <Lines testID={mixed ? `delete-account-removed-${g.id}` : "delete-account-removed"} title="Supprimé" lines={g.text.removed} />
            <Lines testID={mixed ? `delete-account-kept-${g.id}` : "delete-account-kept"} title="Conservé" lines={g.text.kept} note={g.text.note} />
            {g.text.warning ? <Banner tone="warning" message={g.text.warning} /> : null}
          </View>
        ))}

        <AccountDeletionLink label="Voir le détail sur le site" />

        {expiredNames ? <Banner tone="danger" message={`Ta connexion a expiré : le compte n'a pas été supprimé pour ${expiredNames}. Reconnecte-toi, ou supprime-le depuis le site.`} /> : null}
        {failedNames ? <Banner tone="danger" message={`Le compte n'a pas pu être supprimé pour : ${failedNames}. Vérifie ta connexion puis réessaie.`} /> : null}
        {adminRefused ? <Banner tone="danger" message={ADMIN_REFUSED_MESSAGE} /> : null}
        {unexpected ? <Banner tone="danger" message={unexpected} /> : null}

        <Button label="Supprimer définitivement" variant="danger" loading={busy} onPress={() => void confirm()} fullWidth />
        <Button label="Annuler" variant="secondary" disabled={busy} onPress={() => setOpen(false)} fullWidth />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.lg }, lines: { gap: spacing.sm } });
