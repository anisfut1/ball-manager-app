import type { TeamPollResultsDto } from "@/api/endpoints/teamPolls";
import { ReminderPanel } from "@/features/reminders/ReminderPanel";
import { useRemindTeamPoll } from "./useTeamPolls";

/** Bloc « Relance » des résultats d'un sondage d'équipe : le panneau commun, avec les libellés des sondages. */
export function RemindBlock({ pollId, results }: { pollId: string; results: TeamPollResultsDto }) {
  const { remind } = useRemindTeamPoll(pollId);
  const n = results.totals.noResponse;
  return (
    <ReminderPanel
      status={results.reminders}
      pendingCount={n}
      closed={!results.open}
      closedLabel="Sondage clos."
      openLabel="Relancer les sans-réponse"
      pendingLabel={`${n} personne${n > 1 ? "s" : ""} joignable${n > 1 ? "s" : ""} n'${n > 1 ? "ont" : "a"} pas répondu`}
      onSubmit={(message) => remind(message ? { message } : {})}
    />
  );
}
