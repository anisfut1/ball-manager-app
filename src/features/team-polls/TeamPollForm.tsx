import { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { AppText, Banner, Button, SectionHeader, SegmentedControl, TextField } from "@/components/ui";
import { colors, radius, spacing, TOUCH_TARGET } from "@/design";
import { useActiveClub } from "@/auth/SessionProvider";
import { CloseDatePicker } from "@/features/polls/CloseDatePicker";
import { draftIssues, initialDraft, OPTION_MAX, OPTIONS_LIMIT, OPTIONS_MIN, QUESTION_MAX, TITLE_MAX, toCreateBody, type AnswerType, type DraftField, type TeamPollDraft } from "./team-poll-model";
import { teamPollsHref } from "./TeamPollsSection";
import { useCreateTeamPoll } from "./useTeamPolls";

/**
 * Création d'un sondage d'équipe : on le crée ET on l'envoie en un geste.
 * `teams` = équipes que le coach peut viser (l'équipe courante en premier,
 * cochée d'office). Le back juge (`NOT_TEAM_COACH`).
 */
export function TeamPollForm({ teamId, teams }: { teamId: string; teams: readonly { id: string; name: string }[] }) {
  const club = useActiveClub();
  const [draft, setDraft] = useState<TeamPollDraft>(() => initialDraft(teamId));
  const people = club.people.map((p) => p.licencieId);
  const { create, pending, error } = useCreateTeamPoll((poll) =>
    router.replace(teamPollsHref(club.clubSlug, teamId, `/${poll.id}?sent=1&targeted=${poll.targeted ?? 0}&reachable=${poll.reachable ?? 0}`)),
  );
  // Rien en rouge à l'ouverture : une erreur apparaît sous son champ dès qu'on y a touché, ou toutes à l'appui sur « Envoyer ».
  const [touched, setTouched] = useState<ReadonlySet<DraftField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const touch = (field: DraftField) => setTouched((t) => new Set(t).add(field));
  const issues = draftIssues(draft, new Date());
  const under = (field: DraftField) => (submitted || touched.has(field) ? issues.filter((i) => i.field === field).map((i) => i.message) : []);
  const submit = () => {
    if (issues.length > 0) {
      setSubmitted(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      return;
    }
    const body = toCreateBody(draft, people, new Date());
    if (body) create(body);
  };
  const patch = (p: Partial<TeamPollDraft>) => setDraft((d) => ({ ...d, ...p }));
  const setOption = (i: number, label: string) => (touch("options"), patch({ options: draft.options.map((o, j) => (j === i ? label : o)) }));
  const toggleTeam = (id: string) => (touch("teams"), patch({ teamIds: draft.teamIds.includes(id) ? draft.teamIds.filter((t) => t !== id) : [...draft.teamIds, id] }));

  return (
    <View style={styles.form}>
        <View style={styles.field}>
          <TextField label="Titre" value={draft.title} onChangeText={(title) => (touch("title"), patch({ title }))} error={under("title")[0] ?? null} maxLength={TITLE_MAX + 1} editable={!pending} returnKeyType="next" />
          <View style={styles.help}>
            <AppText variant="meta" tone="muted" style={styles.flex}>
              Court, visible sur la carte du sondage (ex. Tournoi de Noël).
            </AppText>
            <AppText variant="meta" tone={draft.title.trim().length > TITLE_MAX ? "danger" : "subtle"}>{`${draft.title.length}/${TITLE_MAX}`}</AppText>
          </View>
        </View>

        <View style={styles.field}>
          <TextField label="Question" value={draft.question} onChangeText={(question) => (touch("question"), patch({ question }))} error={under("question")[0] ?? null} maxLength={QUESTION_MAX + 1} multiline editable={!pending} style={styles.multiline} textAlignVertical="top" />
          <AppText variant="meta" tone={draft.question.trim().length > QUESTION_MAX ? "danger" : "subtle"} style={styles.counter}>{`${draft.question.length}/${QUESTION_MAX}`}</AppText>
        </View>

        <View style={styles.field}>
          <AppText variant="meta" tone="muted" style={styles.label}>
            Type de réponse
          </AppText>
          <SegmentedControl<AnswerType>
            value={draft.answerType}
            onChange={(answerType) => patch({ answerType })}
            options={[
              { value: "single", label: "Un choix" },
              { value: "multiple", label: "Plusieurs" },
              { value: "text", label: "Texte libre" },
            ]}
          />
        </View>

        {draft.answerType !== "text" ? (
          <View style={styles.field}>
            <SectionHeader title="Choix" />
            {draft.options.map((o, i) => (
              <View key={i} style={styles.optionRow}>
                <View style={styles.flex}>
                  <TextField label={`Choix ${i + 1}`} value={o} onChangeText={(t) => setOption(i, t)} maxLength={OPTION_MAX + 1} editable={!pending} />
                </View>
                {draft.options.length > OPTIONS_MIN ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Retirer le choix ${i + 1}`} onPress={() => (touch("options"), patch({ options: draft.options.filter((_, j) => j !== i) }))} hitSlop={spacing.sm} style={styles.remove}>
                    <Ionicons name="close-circle-outline" size={22} color={colors.subtle} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {draft.options.length < OPTIONS_LIMIT ? <Button label="Ajouter un choix" variant="secondary" onPress={() => (touch("options"), patch({ options: [...draft.options, ""] }))} /> : null}
            <FieldErrors messages={under("options")} />
          </View>
        ) : null}

        <View style={styles.field}>
          <SectionHeader title="Équipes" />
          {teams.map((t) => {
            const checked = draft.teamIds.includes(t.id);
            return (
              <Pressable key={t.id} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={t.name} onPress={() => toggleTeam(t.id)} style={styles.teamRow}>
                <Ionicons name={checked ? "checkbox" : "square-outline"} size={22} color={checked ? colors.info : colors.subtle} />
                <AppText variant="body" style={styles.flex}>
                  {t.name}
                </AppText>
              </Pressable>
            );
          })}
          <FieldErrors messages={under("teams")} />
        </View>

        <View style={styles.field}>
          <AppText variant="meta" tone="muted" style={styles.label}>
            Clôture dans
          </AppText>
          <CloseDatePicker value={draft.close} onChange={(close) => (touch("closesAt"), patch({ close }))} error={under("closesAt")[0] ?? null} disabled={pending} />
        </View>

        <View style={styles.switchRow}>
          <AppText variant="body" style={styles.flex}>
            Les joueurs voient les résultats
          </AppText>
          <Switch value={draft.playersSeeResults} onValueChange={(playersSeeResults) => patch({ playersSeeResults })} accessibilityLabel="Les joueurs voient les résultats" disabled={pending} />
        </View>
        <View style={styles.switchRow}>
          <AppText variant="body" style={styles.flex}>
            Relance automatique 48 h avant la fin
          </AppText>
          <Switch value={draft.autoRemind} onValueChange={(autoRemind) => patch({ autoRemind })} accessibilityLabel="Relance automatique 48 h avant la fin" disabled={pending} />
        </View>

        <View style={styles.field}>
          {/* Erreur du serveur : juste au-dessus du bouton. */}
          {error ? <Banner tone="danger" message={error} /> : submitted && issues.length > 0 ? <Banner tone="danger" message="Corrige les champs en rouge avant d'envoyer." /> : null}
          <Button label="Envoyer le sondage" loading={pending} onPress={submit} />
        </View>
    </View>
  );
}

/** Erreurs de validation locales : en rouge (`colors.danger`), même variante de texte qu'avant. */
function FieldErrors({ messages }: { messages: string[] }) {
  return (
    <>
      {messages.map((m) => (
        <AppText key={m} variant="meta" tone="danger">
          {m}
        </AppText>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  field: { gap: spacing.sm },
  label: { fontWeight: "600" },
  multiline: { minHeight: 96 },
  help: { flexDirection: "row", gap: spacing.sm },
  counter: { textAlign: "right" },
  optionRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  remove: { minHeight: TOUCH_TARGET, justifyContent: "center" },
  flex: { flex: 1 },
  teamRow: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  switchRow: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: spacing.md },
});
