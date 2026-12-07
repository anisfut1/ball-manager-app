import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MatchDetailsDto } from "@/api/endpoints/teamLife";
import { AppText } from "@/components/ui";
import { CountUp } from "@/components/motion";
import { useClubAccent } from "@/design/ClubTheme";
import { displayName } from "@/lib/display-name";
import { colors, radius, shadows, spacing } from "@/design";
import { cleanAddress } from "@/features/directions/build-directions-url";
import { GymAddressLink } from "@/features/directions/GymAddressLink";
import { ClubBadge } from "@/features/onboarding/ClubBadge";
import { SheetBox } from "../MatchCard";
import { journeeLabel, MATCH_TZ, matchOutcome, matchStatusLabel } from "../match-model";
import { formatLongDay, formatTime } from "@/lib/dates";

export interface ScoreboardTeam {
  name: string;
  logoName: string;
  logoUrl: string | null;
  isClub: boolean;
  accentColor?: string | null;
}

function TeamColumn({ team, sideLabel, dim }: { team: ScoreboardTeam; sideLabel: string; dim: boolean }) {
  return (
    <View style={styles.team}>
      <ClubBadge name={team.logoName} logoUrl={team.logoUrl} accentColor={team.isClub ? team.accentColor : colors.nightDim} size={56} />
      <AppText variant="eyebrow" style={styles.boardLabel}>
        {sideLabel}
      </AppText>
      <AppText variant="bodyStrong" numberOfLines={3} style={[styles.center, dim ? styles.boardDim : styles.boardInk]}>
        {team.name}
      </AppText>
    </View>
  );
}

/** Tableau de marque de la fiche match (comme le web) : score dominant si joué, heure sinon. */
export function Scoreboard({ match, home, away }: { match: MatchDetailsDto; home: ScoreboardTeam; away: ScoreboardTeam }) {
  const played = match.scoreHome !== null && match.scoreAway !== null;
  const status = matchStatusLabel(match.status);
  const outcome = matchOutcome(match);
  const homeWon = played && (match.scoreHome ?? 0) > (match.scoreAway ?? 0);
  const awayWon = played && (match.scoreAway ?? 0) > (match.scoreHome ?? 0);
  const time = match.matchDatetime ? formatTime(match.matchDatetime, MATCH_TZ) : null;
  const longDate = match.matchDatetime ? formatLongDay(match.matchDatetime, MATCH_TZ) : null;
  const accent = useClubAccent();
  // Sans libellé mais avec adresse : le composant affiche l'adresse, comme sur le reste de la fiche.
  const venue = displayName(match.venueLabel) || (cleanAddress(match.venueAddress) ? null : "Lieu à confirmer");
  return (
    <View style={styles.card} accessibilityLabel="Tableau de marque">
      <View style={styles.top}>
        <AppText variant="eyebrow" numberOfLines={2} style={[styles.flex, styles.boardLabel]}>
          {[match.competitionName, journeeLabel(match.journee), match.numero ? `Rencontre n° ${match.numero}` : null].filter(Boolean).join(" · ") || "Rencontre"}
        </AppText>
      </View>
      <View style={styles.badges}>
        {match.isHome !== null ? (
          <AppText variant="meta" style={styles.boardLabel}>
            {match.isHome ? "Domicile" : "Extérieur"}
          </AppText>
        ) : null}
        {status ? (
          <AppText variant="meta" style={{ color: status.tone === "danger" ? "#F08A78" : "#E8B46A" }}>
            {status.label}
          </AppText>
        ) : null}
        {played && outcome ? <SheetBox outcome={outcome} dark /> : null}
      </View>
      <View style={styles.main}>
        <TeamColumn team={home} sideLabel="Domicile" dim={awayWon} />
        <View style={styles.score}>
          {played ? (
            <View style={styles.scores} accessibilityLabel={`${match.scoreHome} à ${match.scoreAway}`}>
              <View style={styles.scoreCol}>
                <CountUp value={match.scoreHome ?? 0} variant="numeric" style={[styles.big, homeWon || !awayWon ? styles.boardInk : styles.boardDim]} />
                <View style={[styles.lead, { backgroundColor: homeWon ? accent.accent : "transparent" }]} />
              </View>
              <AppText variant="numeric" style={[styles.dash, styles.boardLabel]}>
                :
              </AppText>
              <View style={styles.scoreCol}>
                <CountUp value={match.scoreAway ?? 0} variant="numeric" style={[styles.big, awayWon || !homeWon ? styles.boardInk : styles.boardDim]} />
                <View style={[styles.lead, { backgroundColor: awayWon ? accent.accent : "transparent" }]} />
              </View>
            </View>
          ) : (
            <AppText variant="numeric" style={[styles.big, styles.boardInk]}>
              {time ?? "--:--"}
            </AppText>
          )}
          <AppText variant="eyebrow" style={styles.boardLabel}>
            {played ? "Score final" : time ? "Heure du match" : "Horaire à confirmer"}
          </AppText>
        </View>
        <TeamColumn team={away} sideLabel="Extérieur" dim={homeWon} />
      </View>
      <View style={styles.footer}>
        <View style={styles.meta}>
          <Ionicons name="calendar-outline" size={15} color={colors.nightMuted} />
          <AppText variant="meta" style={styles.boardLabel}>
            {longDate ? longDate.charAt(0).toUpperCase() + longDate.slice(1) : "Date à confirmer"}
          </AppText>
        </View>
        {time ? (
          <View style={styles.meta}>
            <Ionicons name="time-outline" size={15} color={colors.nightMuted} />
            <AppText variant="meta" style={styles.boardLabel}>
              {time}
            </AppText>
          </View>
        ) : null}
        <GymAddressLink label={venue} address={match.venueAddress} variant="meta" tone="inverse" numberOfLines={2} style={styles.meta} />
      </View>
    </View>
  );
}

/** Le tableau d'affichage : panneau sombre, comme dans une salle. */
const BOARD = colors.night;

const styles = StyleSheet.create({
  card: { backgroundColor: BOARD, borderRadius: radius.xl, overflow: "hidden", ...shadows.card },
  top: { flexDirection: "row", paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  badges: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  main: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xxl },
  boardInk: { color: "#FFFFFF" },
  boardDim: { color: colors.nightDim },
  boardLabel: { color: colors.nightMuted },
  team: { flex: 1, alignItems: "center", gap: spacing.xs },
  center: { textAlign: "center" },
  score: { alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.xs },
  big: { fontSize: 48, lineHeight: 54, fontWeight: "600" },
  scores: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  scoreCol: { alignItems: "center", gap: spacing.xs },
  lead: { width: 28, height: 4, borderRadius: 2 },
  dash: { fontSize: 30, lineHeight: 50 },
  footer: { gap: spacing.xs, padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.nightLine },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  flex: { flex: 1 },
});
