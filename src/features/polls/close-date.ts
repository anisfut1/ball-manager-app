import { formatShortDay, formatTime } from "@/lib/dates";

export type ClosePreset = "24h" | "3d" | "1w" | "2w";
/** Raccourci, ou « Autre date… » (`custom`). */
export type CloseChoice = ClosePreset | "custom";

/** Fin de sondage choisie : `choice` vide = rien choisi (réouverture d'un sondage échu). */
export interface CloseValue {
  choice: CloseChoice | null;
  /** ISO, seulement pour `custom`. */
  customAt: string | null;
}

const HOUR = 3_600_000;
export const CLOSE_PRESETS: readonly { value: ClosePreset; label: string; ms: number }[] = [
  { value: "24h", label: "24 h", ms: 24 * HOUR },
  { value: "3d", label: "3 jours", ms: 72 * HOUR },
  { value: "1w", label: "1 semaine", ms: 7 * 24 * HOUR },
  { value: "2w", label: "2 semaines", ms: 14 * 24 * HOUR },
];
export const DEFAULT_PRESET: ClosePreset = "3d";
export const DEFAULT_CLOSE: CloseValue = { choice: DEFAULT_PRESET, customAt: null };
export const NO_CLOSE: CloseValue = { choice: null, customAt: null };

export const PAST_DATE_MESSAGE = "Choisis une date dans le futur.";
export const NO_DATE_MESSAGE = "Choisis une date de fin.";

/** `closesAt = maintenant + durée`. */
export function closesAtFrom(preset: ClosePreset, now: Date): string {
  const ms = (CLOSE_PRESETS.find((p) => p.value === preset) ?? CLOSE_PRESETS[1]!).ms;
  return new Date(now.getTime() + ms).toISOString();
}

/** Date de fin à envoyer, ou `null` si rien (de valide) n'est choisi. */
export function resolveClosesAt(value: CloseValue, now: Date): string | null {
  if (value.choice === null) return null;
  if (value.choice === "custom") return value.customAt && closeDateIssue(value.customAt, now) === null ? value.customAt : null;
  return closesAtFrom(value.choice, now);
}

/** Message d'erreur si la date n'est pas dans le futur, sinon `null`. */
export function closeDateIssue(iso: string, now: Date): string | null {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && t > now.getTime() ? null : PAST_DATE_MESSAGE;
}

/** Erreur d'un choix (affichée sous le sélecteur) : date manquante ou passée. */
export function closeValueIssue(value: CloseValue, now: Date): string | null {
  if (value.choice === null) return NO_DATE_MESSAGE;
  if (value.choice !== "custom") return null;
  return value.customAt ? closeDateIssue(value.customAt, now) : NO_DATE_MESSAGE;
}

/** Le sélecteur commence à maintenant + 1 h (ou à la date déjà choisie, si elle est encore dans le futur). */
export function pickerStart(customAt: string | null, now: Date): Date {
  if (customAt && closeDateIssue(customAt, now) === null) return new Date(customAt);
  return new Date(now.getTime() + HOUR);
}

/** Android : le jour vient de l'étape « date », l'heure de l'étape « heure » ; secondes à zéro. */
export function mergeDateAndTime(date: Date, time: Date): Date {
  const out = new Date(date);
  out.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return out;
}

/** « lun. 22 déc. · 19:00 », dans le fuseau du club. */
export function formatCloseDate(iso: string, tz: string): string {
  return `${formatShortDay(iso, tz)} · ${formatTime(iso, tz)}`;
}
