import { api, auth, call } from "../client";
import type { Dto } from "../types";

/** Checklist hebdomadaire des coachs (docs/COACH_TASKS.md du back), personne active (X-BM-As). */
export type MyCoachChecklistDto = Dto<"MyCoachChecklistDto">;

export const coachTasksApi = {
  mine: (clubSlug: string, as: string) => call(clubSlug, () => api().GET("/v1/public/clubs/{clubSlug}/coach-tasks", { params: { path: { clubSlug }, query: {} }, headers: auth(clubSlug, as) })),
  setDone: (clubSlug: string, as: string, taskId: string, done: boolean, week: string) =>
    done
      ? call(clubSlug, () => api().PUT("/v1/public/clubs/{clubSlug}/coach-tasks/{taskId}/done", { params: { path: { clubSlug, taskId } }, headers: auth(clubSlug, as), body: { week } }))
      : call(clubSlug, () => api().DELETE("/v1/public/clubs/{clubSlug}/coach-tasks/{taskId}/done", { params: { path: { clubSlug, taskId }, query: { week } }, headers: auth(clubSlug, as) })),
};
