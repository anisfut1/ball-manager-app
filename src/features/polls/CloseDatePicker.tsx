import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { AppText, Button, SegmentedControl } from "@/components/ui";
import { spacing, TOUCH_TARGET } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { useActiveClub } from "@/auth/SessionProvider";
import { CLOSE_PRESETS, closeDateIssue, formatCloseDate, mergeDateAndTime, pickerStart, type CloseChoice, type ClosePreset, type CloseValue } from "./close-date";

/**
 * Date de fin d'un sondage : raccourcis (24 h … 2 semaines) ou « Autre date… »
 * (sélecteur natif : date + heure sur iOS, date puis heure sur Android).
 * Commun à la création et à la réouverture. `now` se lit au moment du geste.
 */
export function CloseDatePicker({ value, onChange, error, disabled = false, now = () => new Date() }: { value: CloseValue; onChange: (value: CloseValue) => void; error?: string | null; disabled?: boolean; now?: () => Date }) {
  const { timezone } = useActiveClub();
  const accent = useClubAccent();
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDate, setIosDate] = useState<Date>(() => pickerStart(value.customAt, now()));
  const [pickError, setPickError] = useState<string | null>(null);

  /** Valide une date choisie : passée → message, rien n'est appliqué. */
  const apply = (date: Date): boolean => {
    const issue = closeDateIssue(date.toISOString(), now());
    setPickError(issue);
    if (issue) return false;
    onChange({ choice: "custom", customAt: date.toISOString() });
    return true;
  };

  const openPicker = () => {
    const start = pickerStart(value.customAt, now());
    setPickError(null);
    if (Platform.OS === "android") {
      // Deux étapes : le jour, puis l'heure.
      DateTimePickerAndroid.open({
        value: start,
        mode: "date",
        minimumDate: now(),
        onValueChange: (_event, day) =>
          DateTimePickerAndroid.open({ value: mergeDateAndTime(day, start), mode: "time", is24Hour: true, onValueChange: (_e, time) => apply(mergeDateAndTime(day, time)) }),
      });
      return;
    }
    setIosDate(start);
    setIosOpen(true);
  };

  const pickPreset = (choice: CloseChoice | "") => {
    if (choice === "" || choice === "custom") return;
    setPickError(null);
    setIosOpen(false);
    onChange({ choice: choice as ClosePreset, customAt: null });
  };

  const shown = pickError ?? error ?? null;
  const custom = value.choice === "custom" && value.customAt;

  return (
    <View style={styles.root}>
      <SegmentedControl<CloseChoice | "">
        value={value.choice === "custom" ? "" : (value.choice ?? "")}
        onChange={pickPreset}
        options={CLOSE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
      />
      {custom ? (
        <View style={styles.chosen}>
          <AppText variant="body" style={styles.flex}>
            {formatCloseDate(value.customAt!, timezone)}
          </AppText>
          <Pressable accessibilityRole="link" accessibilityLabel="Modifier la date de fin" disabled={disabled} onPress={openPicker} hitSlop={spacing.sm} style={styles.edit}>
            <AppText variant="callout" color={accent.text}>
              Modifier
            </AppText>
          </Pressable>
        </View>
      ) : (
        <Button label="Autre date…" variant="secondary" disabled={disabled} onPress={openPicker} />
      )}
      {iosOpen ? (
        <View style={styles.ios}>
          <DateTimePicker value={iosDate} mode="datetime" display="spinner" minimumDate={now()} locale="fr-FR" timeZoneName={timezone} onValueChange={(_event, date) => setIosDate(date)} />
          <View style={styles.actions}>
            <Button label="Annuler" variant="ghost" onPress={() => (setPickError(null), setIosOpen(false))} />
            <Button label="Valider" onPress={() => apply(iosDate) && setIosOpen(false)} />
          </View>
        </View>
      ) : null}
      {shown ? (
        <AppText variant="meta" tone="danger">
          {shown}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  chosen: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: spacing.md },
  flex: { flex: 1 },
  edit: { minHeight: TOUCH_TARGET, justifyContent: "center" },
  ios: { gap: spacing.sm },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: spacing.sm },
});
