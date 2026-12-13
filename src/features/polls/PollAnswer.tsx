import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PollPublicDetailDto, PollPublicPerson } from "@/api/endpoints/polls";
import { AppText, Banner, Button, Card, SectionHeader, SegmentedControl, TextField } from "@/components/ui";
import { colors, radius, spacing, TOUCH_TARGET } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { useActiveClub } from "@/auth/SessionProvider";
import { buildRespondBody, defaultPersonId, draftOf, isValidDraft, percent, pollDeadline, pollEyebrow, TEXT_MAX, toggleOption, type Draft } from "./poll-model";
import { useRespondPoll } from "./usePoll";

/** Réponse à un sondage : une personne à la fois, jamais d'autres personnes que celles de l'appareil. */
export function PollAnswer({ detail }: { detail: PollPublicDetailDto }) {
  const club = useActiveClub();
  const { poll, people } = detail;
  const [selected, setSelected] = useState<string | null>(() => defaultPersonId(people));
  const person = people.find((p) => p.licencieId === selected) ?? people[0];

  return (
    <>
      <View style={styles.head}>
        <AppText variant="eyebrow" color={useClubAccent().text}>
          {pollEyebrow(poll)}
        </AppText>
        <AppText variant="title">{poll.question}</AppText>
        {poll.details ? <AppText variant="body">{poll.details}</AppText> : null}
        {detail.open ? (
          <AppText variant="callout" tone="muted">
            {pollDeadline(poll.closesAt, club.timezone)}
          </AppText>
        ) : null}
      </View>
      {!detail.open ? <Banner tone="warning" message="Sondage clos" /> : null}
      {people.length > 1 ? <SegmentedControl options={people.map((p) => ({ value: p.licencieId, label: p.currentResponse ? `${p.firstName} · répondu` : p.firstName }))} value={person?.licencieId ?? ""} onChange={setSelected} /> : null}
      {person ? <AnswerForm key={`${person.licencieId}:${person.currentResponse?.updatedAt ?? ""}`} detail={detail} person={person} /> : null}
      {detail.results ? <Results results={detail.results} /> : null}
    </>
  );
}

function AnswerForm({ detail, person }: { detail: PollPublicDetailDto; person: PollPublicPerson }) {
  const { poll, open } = detail;
  const [draft, setDraft] = useState<Draft>(() => draftOf(person));
  const { respond, pending, error } = useRespondPoll(poll.id);
  const body = buildRespondBody(detail, person.licencieId, draft);
  const answered = person.currentResponse !== null;

  return (
    <View style={styles.form}>
      {poll.answerType === "text" ? (
        open ? (
          <View style={styles.field}>
            <TextField label="Ta réponse" multiline value={draft.text} onChangeText={(text) => setDraft((d) => ({ ...d, text }))} maxLength={TEXT_MAX + 1} style={styles.multiline} textAlignVertical="top" editable={!pending} />
            <AppText variant="meta" tone={draft.text.length > TEXT_MAX ? "danger" : "subtle"} style={styles.counter}>{`${draft.text.length}/${TEXT_MAX}`}</AppText>
          </View>
        ) : (
          <Card>
            <AppText variant="body">{draft.text || "Pas de réponse."}</AppText>
          </Card>
        )
      ) : (
        <View accessibilityRole={poll.answerType === "single" ? "radiogroup" : undefined} style={styles.choices}>
          {poll.options.map((o) => (
            <ChoiceRow key={o.id} label={o.label} multiple={poll.answerType === "multiple"} checked={draft.optionIds.includes(o.id)} disabled={!open || pending} onPress={() => setDraft((d) => ({ ...d, optionIds: toggleOption(poll.answerType, d.optionIds, o.id) }))} />
          ))}
        </View>
      )}
      {open ? (
        <>
          <Button label={answered ? "Modifier la réponse" : `Envoyer pour ${person.firstName}`} loading={pending} disabled={!isValidDraft(poll.answerType, draft)} onPress={() => body && respond(body)} />
          {error ? <Banner tone="danger" message={error} /> : null}
        </>
      ) : null}
    </View>
  );
}

function ChoiceRow({ label, multiple, checked, disabled, onPress }: { label: string; multiple: boolean; checked: boolean; disabled: boolean; onPress: () => void }) {
  const accent = useClubAccent();
  const icon = multiple ? (checked ? "checkbox" : "square-outline") : checked ? "radio-button-on" : "radio-button-off";
  return (
    <Pressable accessibilityRole={multiple ? "checkbox" : "radio"} accessibilityState={{ checked, disabled }} accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.choice, checked && { borderColor: accent.accent }, { opacity: disabled && !checked ? 0.55 : pressed ? 0.8 : 1 }]}>
      <Ionicons name={icon} size={22} color={checked ? accent.text : colors.subtle} />
      <AppText variant="body" style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Results({ results }: { results: NonNullable<PollPublicDetailDto["results"]> }) {
  const { answered, options } = results;
  return (
    <View style={styles.results}>
      <SectionHeader title="Résultats" />
      {options?.map((o) => {
        const pct = percent(o.count, answered);
        return (
          <View key={o.id} style={styles.result} accessible accessibilityLabel={`${o.label} : ${o.count} réponses, ${pct} %`}>
            <View style={styles.resultLine}>
              <AppText variant="callout" style={styles.flex}>
                {o.label}
              </AppText>
              <AppText variant="callout" tone="muted">{`${o.count} · ${pct} %`}</AppText>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${pct}%` }]} />
            </View>
          </View>
        );
      })}
      <AppText variant="meta" tone="muted">{`${answered} réponses`}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  form: { gap: spacing.md },
  field: { gap: spacing.xs },
  multiline: { minHeight: 120 },
  counter: { textAlign: "right" },
  choices: { gap: spacing.sm },
  choice: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  flex: { flex: 1 },
  results: { gap: spacing.md },
  result: { gap: spacing.xs },
  resultLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  track: { height: 8, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted, overflow: "hidden" },
  bar: { height: 8, borderRadius: radius.sm, backgroundColor: colors.info },
});
