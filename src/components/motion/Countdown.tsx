import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { colors, radius, spacing, springs } from "@/design";

const UNITS = [
  { key: "d", label: "jours", size: 86_400, mod: Infinity },
  { key: "h", label: "heures", size: 3_600, mod: 86_400 },
  { key: "m", label: "min", size: 60, mod: 3_600 },
  { key: "s", label: "s", size: 1, mod: 60 },
] as const;

/** Un chiffre du compte à rebours : il tombe en place à chaque changement. */
function Cell({ value, label, animate }: { value: number; label: string; animate: boolean }) {
  const [drop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!animate) return;
    drop.setValue(0);
    Animated.spring(drop, { toValue: 1, ...springs.press, useNativeDriver: true }).start();
  }, [value, animate, drop]);
  const translateY = drop.interpolate({ inputRange: [0, 1], outputRange: [-7, 0] });
  return (
    <View style={styles.cell}>
      <Animated.View style={{ transform: [{ translateY }] }}>
        <AppText variant="numeric" tone="inverse">
          {value}
        </AppText>
      </Animated.View>
      <AppText variant="meta" color={colors.nightMuted} style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

/**
 * Compte à rebours du tableau d'affichage : jours, heures, minutes, secondes
 * avant le match. Passé l'heure, plus rien. Avec « réduire les animations »,
 * les chiffres changent sans bouger.
 */
export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => !cancelled && setAnimate(!reduced));
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);
  const target = Math.floor(new Date(to).getTime() / 1000);
  if (!Number.isFinite(target) || target <= now) return null;
  const rest = target - now;
  return (
    <View accessibilityRole="timer" accessibilityLabel="Temps restant avant le match" style={styles.row}>
      {UNITS.map((u) => (
        <Cell key={u.key} value={Math.floor((rest % u.mod) / u.size)} label={u.label} animate={animate} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  cell: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.nightRaised },
  label: { fontSize: 11, lineHeight: 14 },
});
