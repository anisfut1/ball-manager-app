import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppText } from "@/components/ui";
import { colors, spacing } from "@/design";
import { ClubBadge } from "@/features/onboarding/ClubBadge";
import { LicensedSearchCard } from "./LicensedSearchCard";
import { AccountSignIn } from "@/features/accounts/AccountSignIn";
import { licensedAccessModules, type LicensedAccessModuleId } from "./modules";

const STEPS = ["Retrouve ta fiche avec ton nom", "Crée ton compte ou connecte-toi", "Confirme avec le code reçu"];

/**
 * Porte d'entrée commune des espaces réservés aux licenciés (même
 * architecture visuelle que ball-manager-web) : club + badge « Accès
 * réservé », bulle du module, titre, puis directement la recherche — les
 * étapes passent sous la carte. Multi-club : nom, logo et couleur viennent
 * du club (accent rendu accessible par `deriveClubAccent`).
 */
export function LicensedAccessGate({ module, clubSlug, clubName, logoUrl, accentColor, footer }: { module: LicensedAccessModuleId; clubSlug: string; clubName: string; logoUrl: string | null; accentColor?: string | null; footer?: ReactNode }) {
  const config = licensedAccessModules[module];
  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <View style={styles.clubRow}>
          <ClubBadge name={clubName} logoUrl={logoUrl} accentColor={accentColor} size={28} />
          <AppText variant="callout" style={[styles.strong, styles.flex]} numberOfLines={1}>
            {clubName}
          </AppText>
        </View>
        <AppText variant="display" accessibilityRole="header">
          {config.title}
        </AppText>
        <AppText variant="callout" tone="muted">
          {config.description}
        </AppText>
        <View style={styles.lockRow}>
          <Ionicons name="lock-closed-outline" size={13} color={colors.muted} />
          <AppText variant="meta" tone="muted">
            {config.audience ?? "Réservé aux licenciés du club et à leurs parents"}
          </AppText>
        </View>
      </View>

      <LicensedSearchCard clubSlug={clubSlug} />
      <AccountSignIn clubSlug={clubSlug} />

      <View style={styles.steps} accessibilityLabel="Comment ça marche">
        {STEPS.map((label, index) => (
          <View key={label} style={styles.step}>
            <AppText variant="meta" style={[styles.stepNumber, styles.tabular]}>
              {index + 1}
            </AppText>
            <AppText variant="meta" tone="muted" style={styles.flexShrink}>
              {label}
            </AppText>
          </View>
        ))}
        <AppText variant="meta" tone="muted">
          Un compte par personne, chaque parent peut avoir le sien. La connexion reste mémorisée sur ce téléphone.
        </AppText>
      </View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  hero: { gap: spacing.sm, paddingTop: spacing.sm },
  clubRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs },
  lockRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  steps: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  step: { flexDirection: "row", alignItems: "baseline", gap: spacing.md },
  stepNumber: { width: 12, color: colors.foreground },
  tabular: { fontVariant: ["tabular-nums"] },
  strong: { fontWeight: "600" },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
});
