import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppText, Banner, Button, Sheet } from "@/components/ui";
import { colors, spacing, TOUCH_TARGET } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { CloseDatePicker } from "@/features/polls/CloseDatePicker";
import { NO_CLOSE } from "@/features/polls/close-date";
import { reopenChoice, reopenRequest } from "./reopen-model";
import { useReopenTeamPoll } from "./useTeamPolls";

/**
 * « Rouvrir ce sondage ? » : seul le bouton « Rouvrir » de cette feuille appelle le back.
 * Date d'origine encore future : « Garder » (coché d'office, aucun `closesAt` envoyé) ou une nouvelle date ;
 * sinon, nouvelle date obligatoire. Les erreurs restent dans la feuille.
 */
export function ReopenSheet({ pollId, closesAt, visible, onClose }: { pollId: string; closesAt: string; visible: boolean; onClose: () => void }) {
  const { timezone } = useActiveClub();
  const poll = { closesAt };
  const { canKeep, keepLabel } = reopenChoice(poll, new Date(), timezone);
  const [keep, setKeep] = useState(true);
  const [close, setClose] = useState(NO_CLOSE);
  const { reopen, pending, error, reset } = useReopenTeamPoll(pollId, onClose);
  const request = reopenRequest(poll, { keep, close }, new Date());
  const dismiss = () => (reset(), onClose());
  const choose = (next: boolean) => (reset(), setKeep(next));

  return (
    <Sheet visible={visible} title="Rouvrir ce sondage ?" onClose={dismiss}>
      <AppText variant="body">{"Les joueurs pourront de nouveau répondre. Les réponses reçues sont conservées. Ceux qui n'ont pas répondu seront prévenus."}</AppText>
      {canKeep ? (
        <View style={styles.choices}>
          <Radio label={keepLabel} checked={keep} onPress={() => choose(true)} />
          <Radio label="Choisir une nouvelle date" checked={!keep} onPress={() => choose(false)} />
        </View>
      ) : null}
      {!canKeep || !keep ? <CloseDatePicker value={close} onChange={(v) => (reset(), setClose(v))} disabled={pending} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}
      <Button label="Rouvrir" loading={pending} disabled={request === null} onPress={() => request && reopen(request.closesAt)} />
    </Sheet>
  );
}

function Radio({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} style={styles.radio}>
      <Ionicons name={checked ? "radio-button-on" : "radio-button-off"} size={22} color={checked ? colors.info : colors.subtle} />
      <AppText variant="body" style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choices: { gap: spacing.xs },
  radio: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: spacing.md },
  flex: { flex: 1 },
});
