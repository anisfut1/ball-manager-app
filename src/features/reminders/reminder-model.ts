import type { Dto } from "@/api/types";
import { relativeDayTime } from "@/lib/dates";

export const REMIND_MESSAGE_MAX = 300;
/** Même texte partout (sondage, match, entraînement). */
export const REMIND_HELP = "Le message est gardé dans l'historique, il n'apparaît pas dans la notification.";

type Status = Dto<"ReminderStatusDto">;
export type RemindReason = "closed" | "nobody" | "limit" | "too_soon";

/** Peut-on relancer ? Sinon, pourquoi (dans cet ordre de priorité). */
export function remindState(reminders: Pick<Status, "used" | "max" | "nextAllowedAt">, totals: { noResponse: number }, open: boolean, now: Date): { canRemind: boolean; reason: RemindReason | null } {
  const reason: RemindReason | null = !open ? "closed" : totals.noResponse <= 0 ? "nobody" : reminders.used >= reminders.max ? "limit" : reminders.nextAllowedAt && new Date(reminders.nextAllowedAt).getTime() > now.getTime() ? "too_soon" : null;
  return { canRemind: reason === null, reason };
}

/** Pourquoi on ne peut pas relancer (texte sous le bouton). */
export function reasonText(reason: RemindReason, nextAllowedAt: string | null, tz: string, closedLabel: string): string {
  if (reason === "closed") return closedLabel;
  if (reason === "nobody") return "Personne à relancer.";
  if (reason === "limit") return "Limite de relances atteinte.";
  return `Prochaine relance possible ${relativeDayTime(nextAllowedAt ?? "", tz).toLowerCase()}`;
}

/** Message saisi → corps de l'envoi : nettoyé, `null` s'il est vide. */
export const cleanMessage = (message: string): string | null => message.trim() || null;
