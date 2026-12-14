import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Dto } from "@/api/types";
import { humanMessage } from "@/api/errors";
import { AppText, Banner, Button, Card, SectionHeader, Sheet, TextField } from "@/components/ui";
import { spacing } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { relativeDayTime } from "@/lib/dates";
import { cleanMessage, REMIND_HELP, REMIND_MESSAGE_MAX, reasonText, remindState } from "./reminder-model";

type Entry = Dto<"ReminderHistoryEntryDto"> & { /** Sondages seulement : absent pour les matchs et les entraînements. */ answeredSince?: number };
export type ReminderStatus = Pick<Dto<"ReminderStatusDto">, "used" | "max" | "nextAllowedAt"> & { history?: readonly Entry[] };

export interface ReminderPanelProps {
  status: ReminderStatus;
  pendingCount: number;
  closed: boolean;
  /** Résumé en tête de feuille, ex. « 4 personnes n'ont pas répondu ». */
  pendingLabel: string;
  /** Envoi explicite du coach : `null` si aucun message. Rejette en cas d'erreur (affichée dans la feuille). */
  onSubmit: (message: string | null) => Promise<unknown>;
  openLabel?: string;
  closedLabel?: string;
  /** Sans en-tête ni cartes : à placer dans une carte existante. */
  bare?: boolean;
}

/** Relance d'un coach : compteur, bouton (désactivé avec sa raison), historique, feuille avec message facultatif. */
export function ReminderPanel({ status, pendingCount, closed, pendingLabel, onSubmit, openLabel = "Relancer les sans-réponse", closedLabel = "Clos.", bare = false }: ReminderPanelProps) {
  const { timezone } = useActiveClub();
  const [open, setOpen] = useState(false);
  const state = remindState(status, { noResponse: pendingCount }, !closed, new Date());
  const history = [...(status.history ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  const Box = bare ? View : Card;
  const Entry = bare ? View : Card;

  return (
    <View style={styles.block}>
      {bare ? null : <SectionHeader title="Relance" />}
      <Box style={styles.card}>
        <AppText variant="callout">{`Relances : ${status.used}/${status.max}`}</AppText>
        <Button label={openLabel} variant="secondary" disabled={!state.canRemind} onPress={() => setOpen(true)} />
        {state.reason ? (
          <AppText variant="meta" tone="muted">
            {reasonText(state.reason, status.nextAllowedAt, timezone, closedLabel)}
          </AppText>
        ) : null}
      </Box>
      {history.map((h) => (
        <Entry key={h.id} style={styles.entry}>
          <AppText variant="bodyStrong">{`${relativeDayTime(h.at, timezone)} · ${h.automatic ? "Automatique" : `Par ${h.by?.firstName ?? "un coach"}`}`}</AppText>
          <AppText variant="meta" tone="muted">{`${h.count} relancées${h.answeredSince === undefined ? "" : ` · ${h.answeredSince} ont répondu depuis`}`}</AppText>
          {h.message ? <AppText variant="callout">{h.message}</AppText> : null}
        </Entry>
      ))}
      {open ? <RemindSheet status={status} pendingLabel={pendingLabel} canRemind={state.canRemind} onSubmit={onSubmit} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

/** Feuille de relance : message facultatif, gardé dans l'historique (jamais dans la notification). Se ferme au succès. */
function RemindSheet({ status, pendingLabel, canRemind, onSubmit, onClose }: { status: ReminderStatus; pendingLabel: string; canRemind: boolean; onSubmit: ReminderPanelProps["onSubmit"]; onClose: () => void }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await onSubmit(cleanMessage(message));
      onClose();
    } catch (e) {
      setError(humanMessage(e));
      setPending(false);
    }
  };

  return (
    <Sheet visible title="Relancer" onClose={onClose}>
      <AppText variant="body">{pendingLabel}</AppText>
      <View style={styles.field}>
        <TextField label="Message (facultatif)" value={message} onChangeText={setMessage} maxLength={REMIND_MESSAGE_MAX} multiline editable={!pending} style={styles.multiline} textAlignVertical="top" />
        <AppText variant="meta" tone="subtle" style={styles.counter}>{`${message.length}/${REMIND_MESSAGE_MAX}`}</AppText>
        <AppText variant="meta" tone="muted">
          {REMIND_HELP}
        </AppText>
      </View>
      <AppText variant="callout">{`Relances : ${status.used}/${status.max}`}</AppText>
      <View style={styles.field}>
        <Button label="Relancer" loading={pending} disabled={!canRemind || message.length > REMIND_MESSAGE_MAX} onPress={() => void submit()} />
        {error ? <Banner tone="danger" message={error} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  card: { gap: spacing.sm },
  entry: { gap: 2 },
  field: { gap: spacing.xs },
  multiline: { minHeight: 96 },
  counter: { textAlign: "right" },
});
