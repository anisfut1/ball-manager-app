import type { PollPublicDetailDto, PollPublicPerson, PollRespondBody } from "@/api/endpoints/polls";
import { relativeDayTime } from "@/lib/dates";

export const TEXT_MAX = 1000;

/** « Jusqu'à demain · 19:00 » (« Jusqu'au demain » ne se dit pas). */
export function pollDeadline(closesAt: string, tz: string, now?: Date): string {
  return `Jusqu'à ${relativeDayTime(closesAt, tz, now).toLowerCase()}`;
}

/** Sondage clos avant sa date de fin : « Visible jusqu'à demain · 19:00 ». */
export function pollVisibleUntil(closesAt: string, tz: string, now?: Date): string {
  return `Visible jusqu'à ${relativeDayTime(closesAt, tz, now).toLowerCase()}`;
}

/** Surtitre : sondage du club, ou de l'équipe (avec son nom quand on le connaît). */
export function pollEyebrow(poll: { scope: "club" | "team"; teamName: string | null }): string {
  if (poll.scope === "club") return "Sondage du club";
  return poll.teamName ? `Sondage de l'équipe · ${poll.teamName}` : "Sondage de l'équipe";
}

/** Saisie en cours d'une personne (choix cochés ou texte). */
export interface Draft {
  optionIds: string[];
  text: string;
}

/** Point de départ : la réponse déjà enregistrée de la personne, sinon rien. */
export function draftOf(person: PollPublicPerson | undefined): Draft {
  return { optionIds: [...(person?.currentResponse?.optionIds ?? [])], text: person?.currentResponse?.textAnswer ?? "" };
}

/** Personne sélectionnée par défaut : la première sans réponse, sinon la première. */
export function defaultPersonId(people: readonly PollPublicPerson[]): string | null {
  return (people.find((p) => p.currentResponse === null) ?? people[0])?.licencieId ?? null;
}

/** Règles du contrat : single = 1 choix, multiple ≥ 1, text = 1 à 1000 caractères. */
export function isValidDraft(answerType: PollPublicDetailDto["poll"]["answerType"], draft: Draft): boolean {
  if (answerType === "text") {
    const t = draft.text.trim();
    return t.length >= 1 && draft.text.length <= TEXT_MAX;
  }
  return answerType === "single" ? draft.optionIds.length === 1 : draft.optionIds.length >= 1;
}

/** Coche / décoche un choix : un seul pour `single`, plusieurs pour `multiple`. */
export function toggleOption(answerType: "single" | "multiple" | "text", ids: readonly string[], id: string): string[] {
  if (answerType === "single") return [id];
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

/**
 * Corps de l'envoi. `null` si la personne n'est pas dans `detail.people`
 * ou si la saisie est invalide : on n'envoie jamais pour quelqu'un d'autre.
 */
export function buildRespondBody(detail: PollPublicDetailDto, licencieId: string, draft: Draft): PollRespondBody | null {
  if (!detail.people.some((p) => p.licencieId === licencieId)) return null;
  if (!isValidDraft(detail.poll.answerType, draft)) return null;
  return detail.poll.answerType === "text" ? { licencieId, textAnswer: draft.text.trim() } : { licencieId, optionIds: draft.optionIds };
}

export const percent = (count: number, answered: number): number => (answered > 0 ? Math.round((count / answered) * 100) : 0);

/**
 * Titre puis question en texte secondaire. Sans titre (anciens sondages), la
 * question seule ; jamais de doublon si le titre répète la question.
 */
export function pollHeading(poll: { title?: string | null; question?: string | null }): { heading: string; sub: string | null } {
  const title = poll.title?.trim() || null;
  const question = poll.question?.trim() || null;
  if (!title) return { heading: question ?? "Sondage", sub: null };
  return { heading: title, sub: question && question !== title ? question : null };
}
