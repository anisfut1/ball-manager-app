import { api, auth, call } from "../client";
import type { Dto } from "../types";

/**
 * Sondages (espace public, session d'appareil) : les personnes de l'appareil
 * sont transmises comme `as:<licencieId>`, comme pour l'action center.
 */
export type PollPublicDto = Dto<"PollPublicDto">;
export type PollPublicPerson = Dto<"PollPublicPerson">;
export type PollPublicDetailDto = Dto<"PollPublicDetailDto">;
export type ClubPollAction = Dto<"ClubPollAction">;
export type PollRespondBody = Omit<Dto<"PollRespondDto">, "tokens">;

const asTokens = (licencieIds: readonly string[]) => licencieIds.map((id) => `as:${id}`);

export const pollsApi = {
  detail: (clubSlug: string, people: readonly string[], pollId: string) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/polls/{pollId}", { params: { path: { clubSlug, pollId } }, headers: auth(clubSlug), body: { tokens: asTokens(people) } })),

  respond: (clubSlug: string, people: readonly string[], pollId: string, body: PollRespondBody) =>
    call(clubSlug, () => api().POST("/v1/public/clubs/{clubSlug}/polls/{pollId}/respond", { params: { path: { clubSlug, pollId } }, headers: auth(clubSlug), body: { ...body, tokens: asTokens(people) } })),
};
