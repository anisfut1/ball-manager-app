import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MatchListItem } from "@/api/endpoints/clubSpace";
import { AppText } from "@/components/ui";
import { PressableScale } from "@/components/motion";
import { colors, radius, spacing } from "@/design";
import { useClubAccent } from "@/design/ClubTheme";
import { displayName } from "@/lib/display-name";
import { ClubBadge } from "@/features/onboarding/ClubBadge";
import { clubSideLabel, competitionLine, MATCH_TZ } from "./match-model";

const NOTCH = 10;
const STUB = 96;

function parts(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleString("fr-FR", { timeZone: MATCH_TZ, ...o }).replace(".", "");
  return { weekday: f({ weekday: "short" }), day: f({ day: "2-digit" }), month: f({ month: "short" }), time: f({ hour: "2-digit", minute: "2-digit" }) };
}

/** « Aujourd'hui », « Demain », « Dans 4 jours ». */
export function countdownLabel(iso: string | null, now: Date = new Date()): string | null {
  if (!iso) return null;
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: MATCH_TZ });
  const diff = Math.round((new Date(day(new Date(iso))).getTime() - new Date(day(now)).getTime()) / 86_400_000);
  if (diff < 0) return null;
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  return `Dans ${diff} jours`;
}

/**
 * Le billet du prochain match (comme sur le web) : talon à la couleur du
 * club avec le jour et l'heure, perforation, adversaire en clair.
 */
export function MatchTicket({ match, club, onPress, eyebrow = "Prochain match" }: { match: MatchListItem; club: { name: string; logoUrl: string | null; accentColor?: string | null }; onPress?: () => void; eyebrow?: string }) {
  const accent = useClubAccent();
  const p = parts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const theirs = displayName(match.opponentName) || "Adversaire à confirmer";
  const when = countdownLabel(match.matchDatetime);
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${eyebrow} : ${ours} contre ${theirs}${p ? `, ${p.weekday} ${p.day} ${p.month} à ${p.time}` : ""}`} onPress={onPress} disabled={!onPress} haptic scaleTo={0.98} style={styles.ticket}>
      <View style={styles.main}>
        <AppText variant="meta" tone="muted">
          <AppText variant="meta" style={styles.strong}>
            {eyebrow}
          </AppText>
          {when ? ` · ${when}` : ""}
        </AppText>
        <View style={styles.team}>
          <ClubBadge name={club.name} logoUrl={club.logoUrl} accentColor={club.accentColor} size={32} />
          <AppText variant="title" numberOfLines={1} style={styles.flex}>
            {ours}
          </AppText>
        </View>
        <View style={styles.team}>
          <ClubBadge name={match.opponentName ?? "?"} logoUrl={match.opponentLogoUrl} accentColor="#6E6E67" size={32} />
          <AppText variant="bodyStrong" tone="muted" numberOfLines={2} style={styles.flex}>
            {match.isHome === false ? "à " : "contre "}
            {theirs}
          </AppText>
        </View>
        <View style={styles.meta}>
          <Ionicons name="location-outline" size={14} color={colors.subtle} />
          <AppText variant="meta" tone="muted" numberOfLines={1} style={styles.flex}>
            {displayName(match.venueLabel) || "Salle à confirmer"}
          </AppText>
        </View>
        <AppText variant="meta" tone="subtle" numberOfLines={1}>
          {competitionLine(match)}
        </AppText>
      </View>
      <View style={[styles.stub, { backgroundColor: accent.accent }]}>
        <View style={styles.perforation}>
          {Array.from({ length: 9 }, (_, i) => (
            <View key={i} style={styles.dot} />
          ))}
        </View>
        <AppText variant="meta" color={accent.ink} style={styles.cap}>
          {p?.weekday ?? "Date"}
        </AppText>
        <AppText variant="numeric" color={accent.ink} style={styles.day}>
          {p?.day ?? "--"}
        </AppText>
        <AppText variant="meta" color={accent.ink} style={styles.cap}>
          {p?.month ?? "à fixer"}
        </AppText>
        <AppText variant="numeric" color={accent.ink} style={styles.time}>
          {p?.time ?? "--:--"}
        </AppText>
      </View>
      {/* Encoches de la perforation, de la couleur du fond */}
      <View style={[styles.notch, { top: -NOTCH }]} />
      <View style={[styles.notch, { bottom: -NOTCH }]} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: "row", borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surfaceRaised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  main: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  strong: { color: colors.foreground, fontWeight: "500" },
  team: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.xs },
  flex: { flex: 1 },
  stub: { width: STUB, alignItems: "center", justifyContent: "center", paddingVertical: spacing.lg, gap: 2 },
  perforation: { position: "absolute", left: 0, top: NOTCH + 6, bottom: NOTCH + 6, justifyContent: "space-between" },
  dot: { width: 2, height: 5, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.5)" },
  cap: { textTransform: "capitalize", opacity: 0.85 },
  day: { fontSize: 44, lineHeight: 48 },
  time: { fontSize: 18, lineHeight: 22, marginTop: spacing.sm },
  notch: { position: "absolute", right: STUB - NOTCH, width: NOTCH * 2, height: NOTCH * 2, borderRadius: NOTCH, backgroundColor: colors.background },
});
