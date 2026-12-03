import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MatchListItem } from "@/api/endpoints/clubSpace";
import { AppText } from "@/components/ui";
import { Countdown, PressableScale } from "@/components/motion";
import { colors, radius, spacing } from "@/design";
import { displayName } from "@/lib/display-name";
import { ClubBadge } from "@/features/onboarding/ClubBadge";
import { clubSideLabel, competitionLine, MATCH_TZ } from "./match-model";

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
 * Le prochain match, en bloc nuit (comme sur le web) : les deux équipes face à
 * face, l'heure au centre comme sur le tableau de la salle, le compte à
 * rebours en dessous. Un seul par écran.
 */
export function MatchTicket({ match, club, onPress, eyebrow = "Prochain match" }: { match: MatchListItem; club: { name: string; logoUrl: string | null; accentColor?: string | null }; onPress?: () => void; eyebrow?: string }) {
  const p = parts(match.matchDatetime);
  const ours = clubSideLabel(match, club.name);
  const theirs = displayName(match.opponentName) || "Adversaire à confirmer";
  const when = countdownLabel(match.matchDatetime);
  const home = match.isHome !== false;
  const us = { key: "us", name: ours, logoName: club.name, logoUrl: club.logoUrl, accentColor: club.accentColor ?? null, ours: true };
  const them = { key: "them", name: theirs, logoName: match.opponentName ?? "?", logoUrl: match.opponentLogoUrl, accentColor: colors.nightDim, ours: false };
  // Comme sur la feuille de match : l'équipe qui reçoit à gauche.
  const [left, right] = home ? [us, them] : [them, us];
  const side = (team: typeof us) => (
    <View style={styles.side}>
      <ClubBadge name={team.logoName} logoUrl={team.logoUrl} accentColor={team.accentColor} size={52} />
      <AppText variant="headline" numberOfLines={2} color={team.ours ? "#FFFFFF" : colors.nightMuted} style={styles.teamName}>
        {team.name}
      </AppText>
    </View>
  );
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${eyebrow} : ${ours} contre ${theirs}${p ? `, ${p.weekday} ${p.day} ${p.month} à ${p.time}` : ""}`} onPress={onPress} disabled={!onPress} haptic scaleTo={0.97} style={styles.board}>
      <View style={styles.top}>
        <AppText variant="meta" color={colors.nightMuted} numberOfLines={1} style={styles.flex}>
          <AppText variant="meta" style={styles.strong}>
            {eyebrow}
          </AppText>
          {when ? ` · ${when}` : ""}
        </AppText>
        <AppText variant="meta" color={colors.nightMuted} style={styles.cap}>
          {p ? `${p.weekday} ${p.day} ${p.month}` : "Date à fixer"}
        </AppText>
      </View>
      <View style={styles.duel}>
        {side(left)}
        <View style={styles.clock}>
          <AppText variant="numeric" tone="inverse" style={styles.time}>
            {p?.time ?? "--:--"}
          </AppText>
          <AppText variant="meta" color={colors.nightMuted}>
            {home ? "Domicile" : "Extérieur"}
          </AppText>
        </View>
        {side(right)}
      </View>
      <View style={styles.meta}>
        <Ionicons name="location-outline" size={14} color={colors.nightMuted} />
        <AppText variant="meta" color={colors.nightMuted} numberOfLines={1}>
          {displayName(match.venueLabel) || "Salle à confirmer"}
        </AppText>
      </View>
      {match.matchDatetime ? <Countdown to={match.matchDatetime} /> : null}
      <AppText variant="meta" color={colors.nightDim} numberOfLines={1} style={styles.center}>
        {competitionLine(match)}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: radius.xl, backgroundColor: colors.night, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  strong: { color: "#FFFFFF", fontWeight: "600" },
  cap: { textTransform: "capitalize" },
  flex: { flex: 1 },
  duel: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  side: { flex: 1, alignItems: "center", gap: spacing.sm },
  teamName: { textAlign: "center", fontSize: 15, lineHeight: 18 },
  clock: { alignItems: "center", gap: 2 },
  time: { fontSize: 40, lineHeight: 44, fontWeight: "700" },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs },
  center: { textAlign: "center" },
});
