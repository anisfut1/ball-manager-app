import { teamPollTokens, type CreateTeamPollBody, type TeamPollReminders, type TeamPollResultsDto, type TeamPollSummary } from "@/api/endpoints/teamPolls";
import { pollDeadline } from "@/features/polls/poll-model";
import { relativeDay } from "@/lib/dates";

export type AnswerType = "single" | "multiple" | "text";
export type ClosePreset = "24h" | "3d" | "1w" | "2w";

const HOUR = 3_600_000;
export const CLOSE_PRESETS: readonly { value: ClosePreset; label: string; ms: number }[] = [
  { value: "24h", label: "24 h", ms: 24 * HOUR },
  { value: "3d", label: "3 jours", ms: 72 * HOUR },
  { value: "1w", label: "1 semaine", ms: 7 * 24 * HOUR },
  { value: "2w", label: "2 semaines", ms: 14 * 24 * HOUR },
];
export const DEFAULT_PRESET: ClosePreset = "3d";

export const QUESTION_MAX = 200;
export const OPTION_MAX = 120;
export const OPTIONS_MIN = 2;
export const OPTIONS_LIMIT = 20;
export const TEAMS_LIMIT = 20;
export const REMIND_MESSAGE_MAX = 300;
/** Aperçu de la liste d'équipe : au-delà, « Tout voir ». */
export const TEAM_SECTION_MAX = 3;

/** `closesAt = maintenant + durée` : pas de sélecteur de date. */
export function closesAtFrom(preset: ClosePreset, now: Date): string {
  const ms = (CLOSE_PRESETS.find((p) => p.value === preset) ?? CLOSE_PRESETS[1]!).ms;
  return new Date(now.getTime() + ms).toISOString();
}

export interface TeamPollDraft {
  question: string;
  answerType: AnswerType;
  options: string[];
  teamIds: string[];
  preset: ClosePreset;
  /** « Les joueurs voient les résultats » (éteint par défaut → `staff`). */
  playersSeeResults: boolean;
  autoRemind: boolean;
}

export function initialDraft(teamId: string): TeamPollDraft {
  return { question: "", answerType: "single", options: ["", ""], teamIds: [teamId], preset: DEFAULT_PRESET, playersSeeResults: false, autoRemind: true };
}

const norm = (label: string) => label.trim().toLocaleLowerCase("fr");

/** Erreurs (en français) selon le contrat ; liste vide = sondage envoyable. */
export function validateDraft(draft: TeamPollDraft): string[] {
  const errors: string[] = [];
  const question = draft.question.trim();
  if (question.length < 1) errors.push("Écris la question.");
  if (question.length > QUESTION_MAX) errors.push(`La question fait ${QUESTION_MAX} caractères au plus.`);
  if (draft.answerType !== "text") {
    const labels = draft.options.map(norm);
    if (draft.options.length < OPTIONS_MIN) errors.push(`Il faut au moins ${OPTIONS_MIN} choix.`);
    if (draft.options.length > OPTIONS_LIMIT) errors.push(`${OPTIONS_LIMIT} choix au plus.`);
    if (labels.some((l) => l.length === 0)) errors.push("Un choix est vide.");
    if (draft.options.some((o) => o.trim().length > OPTION_MAX)) errors.push(`Un choix fait ${OPTION_MAX} caractères au plus.`);
    if (new Set(labels.filter(Boolean)).size < labels.filter(Boolean).length) errors.push("Deux choix sont identiques.");
  }
  if (draft.teamIds.length < 1) errors.push("Choisis au moins une équipe.");
  if (draft.teamIds.length > TEAMS_LIMIT) errors.push(`${TEAMS_LIMIT} équipes au plus.`);
  return errors;
}

/** Corps de l'envoi : pas d'`options` pour `text`, libellés nettoyés, `tokens` de toutes les personnes. */
export function toCreateBody(draft: TeamPollDraft, people: readonly string[], now: Date): CreateTeamPollBody {
  return {
    question: draft.question.trim(),
    answerType: draft.answerType,
    ...(draft.answerType === "text" ? {} : { options: draft.options.map((o) => o.trim()) }),
    closesAt: closesAtFrom(draft.preset, now),
    teamIds: draft.teamIds,
    resultsVisibility: draft.playersSeeResults ? "respondents" : "staff",
    autoRemind: draft.autoRemind,
    tokens: teamPollTokens(people),
  };
}

/** Sondages d'une équipe, dans l'ordre du back (ouverts d'abord). */
export function pollsOfTeam(list: readonly TeamPollSummary[], teamId: string): TeamPollSummary[] {
  return list.filter((p) => p.teams.some((t) => t.id === teamId));
}

/** « Jusqu'à demain · 19:00 » si ouvert, sinon « Clos hier » / « Clos sam. 18 oct. ». */
export function deadlineLabel(poll: Pick<TeamPollSummary, "open" | "closesAt" | "closedAt">, tz: string, now?: Date): string {
  if (poll.open) return pollDeadline(poll.closesAt, tz, now);
  return `Clos ${relativeDay(poll.closedAt ?? poll.closesAt, tz, now).toLowerCase()}`;
}

export type RemindBlock = "closed" | "nobody" | "limit" | "too_soon";

/** Peut-on relancer ? Sinon, pourquoi (dans cet ordre de priorité). */
export function remindState(reminders: Pick<TeamPollReminders, "used" | "max" | "nextAllowedAt">, totals: Pick<TeamPollResultsDto["totals"], "noResponse">, open: boolean, now: Date): { canRemind: boolean; reason: RemindBlock | null } {
  const reason: RemindBlock | null = !open ? "closed" : totals.noResponse <= 0 ? "nobody" : reminders.used >= reminders.max ? "limit" : reminders.nextAllowedAt && new Date(reminders.nextAllowedAt).getTime() > now.getTime() ? "too_soon" : null;
  return { canRemind: reason === null, reason };
}
