import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { coachTasksApi, type MyCoachChecklistDto } from "@/api/endpoints/coachTasks";
import { humanMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { AppText, Badge, Banner, Card, SectionHeader } from "@/components/ui";
import { colors, radius, spacing } from "@/design";
import { weekRangeLabel } from "./coach-week";

/**
 * « Ma checklist de la semaine » (comme l'accueil du web) : tâches que les
 * admins du club ont affectées au coach. Rien pour un licencié qui n'est pas
 * coach et n'a aucune tâche ; une panne n'empêche pas l'accueil.
 */
export function CoachChecklist({ clubSlug, as }: { clubSlug: string; as: string }) {
  const client = useQueryClient();
  const key = queryKeys.coachChecklist(clubSlug, as);
  const query = useQuery({ queryKey: key, queryFn: () => coachTasksApi.mine(clubSlug, as), enabled: !!as });
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const data = query.data;

  if (!data || (!data.isCoach && data.items.length === 0)) return null;

  async function toggle(taskId: string, done: boolean) {
    if (!data) return;
    setPending(taskId);
    setError(null);
    client.setQueryData<MyCoachChecklistDto>(key, { ...data, items: data.items.map((i) => (i.taskId === taskId ? { ...i, done } : i)) });
    try {
      client.setQueryData(key, await coachTasksApi.setDone(clubSlug, as, taskId, done, data.week));
    } catch (err) {
      client.setQueryData(key, data);
      setError(humanMessage(err));
    } finally {
      setPending(null);
    }
  }

  const left = data.items.filter((i) => !i.done).length;
  return (
    <>
      <SectionHeader title={left > 0 ? `Ma checklist de la semaine · ${left}` : "Ma checklist de la semaine"} />
      <Card>
        <View style={styles.head}>
          <AppText variant="meta" tone="muted" style={styles.flex}>
            Semaine {weekRangeLabel(data.week)}
          </AppText>
          {data.items.length ? <Badge tone={left === 0 ? "success" : "warning"} label={left === 0 ? "Tout est fait" : `${left} à faire`} /> : null}
        </View>
        {error ? <Banner tone="danger" message={error} /> : null}
        {data.items.length === 0 ? (
          <AppText variant="callout" tone="muted">
            Rien à faire cette semaine. Le club t&apos;ajoutera ici les actions à mener.
          </AppText>
        ) : (
          data.items.map((item) => (
            <Pressable
              key={item.taskId}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.done, disabled: pending === item.taskId }}
              accessibilityLabel={item.title}
              disabled={pending === item.taskId}
              onPress={() => toggle(item.taskId, !item.done)}
              style={({ pressed }) => [styles.row, (pressed || pending === item.taskId) && styles.pressed]}
            >
              <View style={[styles.box, item.done && styles.boxDone]}>{item.done ? <Ionicons name="checkmark" size={18} color="#fff" /> : null}</View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" tone={item.done ? "muted" : undefined} style={item.done ? styles.strike : undefined}>
                  {item.title}
                </AppText>
                {item.notes ? (
                  <AppText variant="meta" tone="muted">
                    {item.notes}
                  </AppText>
                ) : null}
                {item.overdue && !item.done ? <Badge tone="danger" label="En retard" /> : null}
              </View>
            </Pressable>
          ))
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  flex: { flex: 1, gap: spacing.xs },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm },
  pressed: { opacity: 0.6 },
  box: { width: 26, height: 26, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center", marginTop: 1 },
  boxDone: { backgroundColor: colors.success, borderColor: colors.success },
  strike: { textDecorationLine: "line-through" },
});
