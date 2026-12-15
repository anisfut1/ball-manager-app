import { teamPollTokens, type CreateTeamPollBody, type TeamPollSummary } from "@/api/endpoints/teamPolls";
import { closeValueIssue, DEFAULT_CLOSE, resolveClosesAt, type CloseValue } from "@/features/polls/close-date";
import { pollDeadline } from "@/features/polls/poll-model";
import { relativeDay } from "@/lib/dates";

export type AnswerType = "single" | "multiple" | "text";
export { CLOSE_PRESETS, closesAtFrom, DEFAULT_PRESET, type ClosePreset } from "@/features/polls/close-date";

export const TITLE_MAX = 80;
export const QUESTION_MAX = 200;
export const OPTION_MAX = 120;
export const OPTIONS_MIN = 2;
export const OPTIONS_LIMIT = 20;
export const TEAMS_LIMIT = 20;
/** Aperçu de la liste d'équipe : au-delà, « Tout voir ». */
export const TEAM_SECTION_MAX = 3;

export interface TeamPollDraft {
  title: string;
  question: string;
  answerType: AnswerType;
  options: string[];
  teamIds: string[];
  close: CloseValue;
  /** « Les joueurs voient les résultats » (éteint par défaut → `staff`). */
  playersSeeResults: boolean;
  autoRemind: boolean;
}

export function initialDraft(teamId: string): TeamPollDraft {
  return { title: "", question: "", answerType: "single", options: ["", ""], teamIds: [teamId], close: DEFAULT_CLOSE, playersSeeResults: false, autoRemind: true };
}

const norm = (label: string) => label.trim().toLocaleLowerCase("fr");

export type DraftField = "title" | "question" | "options" | "teams" | "closesAt";
export interface DraftIssue {
  field: DraftField;
  message: string;
}

/** Erreurs (en français) selon le contrat, chacune rattachée à son champ. */
export function draftIssues(draft: TeamPollDraft, now: Date = new Date()): DraftIssue[] {
  const issues: DraftIssue[] = [];
  const add = (field: DraftField, message: string) => issues.push({ field, message });
  const title = draft.title.trim();
  if (title.length < 1) add("title", "Donne un titre au sondage.");
  if (title.length > TITLE_MAX) add("title", `Le titre fait ${TITLE_MAX} caractères au plus.`);
  const question = draft.question.trim();
  if (question.length < 1) add("question", "Écris la question.");
  if (question.length > QUESTION_MAX) add("question", `La question fait ${QUESTION_MAX} caractères au plus.`);
  if (draft.answerType !== "text") {
    const labels = draft.options.map(norm);
    if (draft.options.length < OPTIONS_MIN) add("options", `Il faut au moins ${OPTIONS_MIN} choix.`);
    if (draft.options.length > OPTIONS_LIMIT) add("options", `${OPTIONS_LIMIT} choix au plus.`);
    if (labels.some((l) => l.length === 0)) add("options", "Un choix est vide.");
    if (draft.options.some((o) => o.trim().length > OPTION_MAX)) add("options", `Un choix fait ${OPTION_MAX} caractères au plus.`);
    if (new Set(labels.filter(Boolean)).size < labels.filter(Boolean).length) add("options", "Deux choix sont identiques.");
  }
  if (draft.teamIds.length < 1) add("teams", "Choisis au moins une équipe.");
  if (draft.teamIds.length > TEAMS_LIMIT) add("teams", `${TEAMS_LIMIT} équipes au plus.`);
  const closeIssue = closeValueIssue(draft.close, now);
  if (closeIssue) add("closesAt", closeIssue);
  return issues;
}

/** Messages seuls ; liste vide = sondage envoyable. */
export const validateDraft = (draft: TeamPollDraft, now: Date = new Date()): string[] => draftIssues(draft, now).map((i) => i.message);

/**
 * Corps de l'envoi : titre et libellés nettoyés, pas d'`options` pour `text`, `tokens` de toutes les personnes.
 * `null` sans titre ou sans date de fin valide : on ne crée jamais un tel sondage.
 */
export function toCreateBody(draft: TeamPollDraft, people: readonly string[], now: Date): CreateTeamPollBody | null {
  const title = draft.title.trim();
  const closesAt = resolveClosesAt(draft.close, now);
  if (title.length < 1 || closesAt === null) return null;
  return {
    title,
    question: draft.question.trim(),
    answerType: draft.answerType,
    ...(draft.answerType === "text" ? {} : { options: draft.options.map((o) => o.trim()) }),
    closesAt,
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
