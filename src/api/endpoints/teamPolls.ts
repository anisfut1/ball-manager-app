import { api, auth, call } from "../client";
import type { Dto } from "../types";

/**
 * Sondages d'équipe côté coach (espace public, session d'appareil). Toutes les
 * routes sont des POST et reçoivent les personnes de l'appareil comme
 * `as:<licencieId>` : les droits de coach sont calculés par le back.
 */
export type TeamPollDto = Dto<"PollDto">;
export type TeamPollListDto = Dto<"TeamPollListDto">;
export type TeamPollSummary = Dto<"TeamPollSummaryDto">;
export type TeamPollResultsDto = Dto<"PollResultsDto">;
export type TeamPollRecipientListDto = Dto<"PollRecipientListDto">;
export type TeamPollRecipient = Dto<"PollRecipientDto">;
export type TeamPollRemindResultDto = Dto<"PollRemindResultDto">;
export type TeamPollReminders = TeamPollResultsDto["reminders"];
export type CreateTeamPollBody = Dto<"CreateTeamPollDto">;
export type TeamPollRemindBody = Pick<Dto<"TeamPollRemindDto">, "message" | "licencieIds">;
/** `no_response`, `answered`, `unreachable` ou `option:<id>`. */
export type TeamPollRecipientStatus = "no_response" | "answered" | "unreachable";

/** Personnes de l'appareil : `as:<licencieId>`. */
export const teamPollTokens = (licencieIds: readonly string[]) => licencieIds.map((id) => `as:${id}`);
const asTokens = teamPollTokens;
const path = (clubSlug: string, pollId: string) => ({ path: { clubSlug, pollId } });

export const teamPollsApi = {
  /** Crée ET envoie : le corps porte déjà les `tokens` (voir `toCreateBody`). */
  create: (clubSlug: string, body: CreateTeamPollBody) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls", { params: { path: { clubSlug } }, headers: auth(clubSlug), body })),

  list: (clubSlug: string, people: readonly string[]) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/list", { params: { path: { clubSlug } }, headers: auth(clubSlug), body: { tokens: asTokens(people) } })),

  results: (clubSlug: string, people: readonly string[], pollId: string) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/results", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { tokens: asTokens(people) } })),

  recipients: (clubSlug: string, people: readonly string[], pollId: string, query: { status?: string; q?: string; cursor?: string } = {}) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/recipients", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { ...query, tokens: asTokens(people) } })),

  remind: (clubSlug: string, people: readonly string[], pollId: string, body: TeamPollRemindBody = {}) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/remind", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { ...body, tokens: asTokens(people) } })),

  close: (clubSlug: string, people: readonly string[], pollId: string) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/close", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { tokens: asTokens(people) } })),

  /** Rouvre un sondage clos ou échu. Sans `closesAt`, le back garde la date d'origine si elle est encore dans le futur. */
  reopen: (clubSlug: string, people: readonly string[], pollId: string, closesAt?: string) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/reopen", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { tokens: asTokens(people), ...(closesAt ? { closesAt } : {}) } })),

  remove: (clubSlug: string, people: readonly string[], pollId: string) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/team-polls/{pollId}/delete", { params: path(clubSlug, pollId), headers: auth(clubSlug), body: { tokens: asTokens(people) } })),
};
