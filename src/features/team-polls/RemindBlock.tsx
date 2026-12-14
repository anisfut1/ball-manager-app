import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { TeamPollResultsDto } from "@/api/endpoints/teamPolls";
import { AppText, Banner, Button, Card, SectionHeader, Sheet, TextField } from "@/components/ui";
import { spacing } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { relativeDayTime } from "@/lib/dates";
import { REMIND_MESSAGE_MAX, remindState, type RemindBlock as RemindReason } from "./team-poll-model";
import { useRemindTeamPoll } from "./useTeamPolls";

/** Pourquoi on ne peut pas relancer (texte sous le bouton). */
function reasonText(reason: RemindReason, nextAllowedAt: string | null, tz: string): string {
  if (reason === "closed") return "Sondage clos.";
  if (reason === "nobody") return "Personne à relancer.";
  if (reason === "limit") return "Limite de relances atteinte.";
  return `Prochaine relance possible ${relativeDayTime(nextAllowedAt ?? "", tz).toLowerCase()}`;
}

/** Bloc « Relance » des résultats : état, bouton, historique du plus récent au plus ancien. */
export function RemindBlock({ pollId, results }: { pollId: string; results: TeamPollResultsDto }) {
  const { timezone } = useActiveClub();
  const [open, setOpen] = useState(false);
  const { reminders, totals } = results;
  const state = remindState(reminders, totals, results.open, new Date());
  const history = [...(reminders.history ?? [])].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <View style={styles.block}>
      <SectionHeader title="Relance" />
      <Card style={styles.card}>
        <AppText variant="callout">{`Relances : ${reminders.used}/${reminders.max}`}</AppText>
        <Button label="Relancer les sans-réponse" variant="secondary" disabled={!state.canRemind} onPress={() => setOpen(true)} />
        {state.reason ? (
          <AppText variant="meta" tone="muted">
            {reasonText(state.reason, reminders.nextAllowedAt, timezone)}
          </AppText>
        ) : null}
      </Card>
      {history.map((h) => (
        <Card key={h.id} style={styles.entry}>
          <AppText variant="bodyStrong">{`${relativeDayTime(h.at, timezone)} · ${h.automatic ? "Automatique" : `Par ${h.by?.firstName ?? "un coach"}`}`}</AppText>
          <AppText variant="meta" tone="muted">{`${h.count} relancées · ${h.answeredSince} ont répondu depuis`}</AppText>
          {h.message ? <AppText variant="callout">{h.message}</AppText> : null}
        </Card>
      ))}
      {open ? <RemindSheet pollId={pollId} results={results} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

/** Feuille de relance : message facultatif, gardé dans l'historique (jamais dans la notification). */
function RemindSheet({ pollId, results, onClose }: { pollId: string; results: TeamPollResultsDto; onClose: () => void }) {
  const [message, setMessage] = useState("");
  const { remind, pending, error } = useRemindTeamPoll(pollId, onClose);
  const { reminders, totals } = results;
  const state = remindState(reminders, totals, results.open, new Date());
  const text = message.trim();

  return (
    <Sheet visible title="Relancer" onClose={onClose}>
      <AppText variant="body">{`${totals.noResponse} personne${totals.noResponse > 1 ? "s" : ""} joignable${totals.noResponse > 1 ? "s" : ""} n'${totals.noResponse > 1 ? "ont" : "a"} pas répondu`}</AppText>
      <View style={styles.field}>
        <TextField label="Message (facultatif)" value={message} onChangeText={setMessage} maxLength={REMIND_MESSAGE_MAX} multiline editable={!pending} style={styles.multiline} textAlignVertical="top" />
        <AppText variant="meta" tone="subtle" style={styles.counter}>{`${message.length}/${REMIND_MESSAGE_MAX}`}</AppText>
        <AppText variant="meta" tone="muted">
          Le message est gardé dans l&apos;historique, il n&apos;apparaît pas dans la notification.
        </AppText>
      </View>
      <AppText variant="callout">{`Relances : ${reminders.used}/${reminders.max}`}</AppText>
      <View style={styles.field}>
        <Button label="Relancer" loading={pending} disabled={!state.canRemind} onPress={() => remind(text ? { message: text } : {})} />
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
