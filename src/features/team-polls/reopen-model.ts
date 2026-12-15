import { resolveClosesAt, type CloseValue } from "@/features/polls/close-date";
import { relativeDayTime } from "@/lib/dates";

/** « Rouvrir » est proposé quand le sondage n'est pas ouvert : clos à la main, ou envoyé et échu (jamais un brouillon). */
export const canReopen = (poll: { open: boolean; status: string }): boolean => !poll.open && poll.status !== "draft";

/** Garder la date de fin d'origine n'est possible que si elle est encore dans le futur. */
export function reopenChoice(poll: { closesAt: string }, now: Date, tz = "Europe/Paris"): { canKeep: boolean; keepLabel: string } {
  const canKeep = new Date(poll.closesAt).getTime() > now.getTime();
  return { canKeep, keepLabel: `Garder la date de fin (${relativeDayTime(poll.closesAt, tz, now).toLowerCase()})` };
}

export interface ReopenState {
  /** Coché = on garde la date d'origine (sans `closesAt`). */
  keep: boolean;
  close: CloseValue;
}

/** Ce qu'on envoie : `{}` pour garder la date d'origine, `{ closesAt }` pour une nouvelle, `null` tant que rien de valide n'est choisi. */
export function reopenRequest(poll: { closesAt: string }, state: ReopenState, now: Date): { closesAt?: string } | null {
  if (reopenChoice(poll, now).canKeep && state.keep) return {};
  const closesAt = resolveClosesAt(state.close, now);
  return closesAt ? { closesAt } : null;
}
