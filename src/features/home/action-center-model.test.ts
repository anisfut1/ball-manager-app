import type { ClubPollAction } from "@/api/endpoints/polls";
import type { ActionCenterAction, ActionCenterDto, TrainingOccurrenceDto } from "@/api/endpoints/teamLife";
import { actionKey, applyAnswer, isPending, isPollClosed, personLabel, pollPeopleLabel, sortActions } from "./action-center-model";

const team = { id: "t-u15f", name: "U15F" };
const training = (id: string): TrainingOccurrenceDto => ({ id, seriesId: null, team, startsAt: "2026-10-16T17:00:00Z", endsAt: "2026-10-16T18:30:00Z", location: { clubVenueId: null, label: "Gymnase" } as TrainingOccurrenceDto["location"], status: "scheduled", cancelReason: null, isModified: false, counts: null, canManage: false, attendance: null });
const match = { id: "m1", team, startsAt: "2026-10-17T16:00:00Z", isHome: true, opponent: "Agde", venueName: "Gymnase", venueAddress: null, status: "scheduled" };

const trainingAction: ActionCenterAction = { type: "TRAINING_RESPONSE", licencieId: "lina", firstName: "Lina", training: training("o1"), currentResponse: null };
const availability: ActionCenterAction = { type: "MATCH_AVAILABILITY", licencieId: "lina", firstName: "Lina", match, currentResponse: null, reminded: false };
const laundry: ActionCenterAction = { type: "LAUNDRY_DUTY", licencieId: "lina", firstName: "Lina", match, seenAt: null };
const coachSummary: ActionCenterAction = { type: "COACH_TRAINING_SUMMARY", coachLicencieId: "coach", training: training("o2") };

const dto = (actions: ActionCenterAction[]): ActionCenterDto => ({ people: [], canAddRelative: false, invalidTokenIndexes: [], actions, upcoming: [] });

describe("Action Center", () => {
  it("réponse optimiste : seule l'action visée change, l'original reste intact (retour en arrière possible)", () => {
    const before = dto([trainingAction, availability]);
    const after = applyAnswer(before, { kind: "training", occurrenceId: "o1", licencieId: "lina", response: "PRESENT" });
    expect(after.actions[0]).toMatchObject({ currentResponse: "PRESENT" });
    expect(after.actions[1]).toBe(availability);
    expect(before.actions[0]).toMatchObject({ currentResponse: null });
  });

  it("un autre enfant sur la même séance n'est pas modifié", () => {
    const hugo: ActionCenterAction = { ...trainingAction, licencieId: "hugo", firstName: "Hugo" };
    const after = applyAnswer(dto([trainingAction, hugo]), { kind: "training", occurrenceId: "o1", licencieId: "hugo", response: "ABSENT" });
    expect(after.actions.map((a) => (a.type === "TRAINING_RESPONSE" ? a.currentResponse : null))).toEqual([null, "ABSENT"]);
  });

  it("disponibilité et « J'ai vu » (maillots)", () => {
    const after = applyAnswer(applyAnswer(dto([availability, laundry]), { kind: "availability", matchId: "m1", licencieId: "lina", response: "AVAILABLE" }), { kind: "laundry-seen", matchId: "m1", licencieId: "lina", at: "2026-10-15T10:00:00Z" });
    expect(after.actions.every((a) => !isPending(a))).toBe(true);
  });

  it("ordre : ce qui attend une réponse d'abord, convocation en tête", () => {
    const answered: ActionCenterAction = { ...trainingAction, currentResponse: "PRESENT" };
    const sorted = sortActions([coachSummary, answered, laundry, availability]);
    expect(sorted.map((a) => a.type)).toEqual(["MATCH_AVAILABILITY", "LAUNDRY_DUTY", "TRAINING_RESPONSE", "COACH_TRAINING_SUMMARY"]);
  });

  it("clés stables et libellé « LINA · U15F »", () => {
    expect(new Set([trainingAction, availability, laundry, coachSummary].map(actionKey)).size).toBe(4);
    expect(personLabel("Lina", "U15F")).toBe("Lina · U15F");
    expect(personLabel("Lina", null)).toBe("Lina");
  });
});

describe("sondage du club", () => {
  const NOW = new Date("2026-10-15T10:00:00Z");
  const response = { optionIds: ["a"], textAnswer: null, updatedAt: "2026-10-14T10:00:00Z" };
  const person = (firstName: string, answered: boolean) => ({ licencieId: firstName.toLowerCase(), firstName, currentResponse: answered ? response : null, reminded: false });
  const poll = (people: ClubPollAction["people"], closesAt = "2026-10-20T10:00:00Z"): ClubPollAction => ({
    type: "CLUB_POLL",
    open: true,
    poll: { id: "p1", scope: "club", title: null, question: "Tournoi ?", details: null, answerType: "single", options: [{ id: "a", label: "Oui" }], closesAt, teamName: null },
    people,
  });

  it("clé stable par sondage (pas par personne)", () => {
    expect(actionKey(poll([person("Lina", false), person("Adam", false)]))).toBe("poll:p1");
  });

  it("en attente : une personne sans réponse et sondage ouvert", () => {
    expect(isPending(poll([person("Lina", true), person("Adam", false)]), NOW)).toBe(true);
  });
  it("tout le monde a répondu : plus en attente", () => {
    expect(isPending(poll([person("Lina", true), person("Adam", true)]), NOW)).toBe(false);
  });
  it("sondage rouvert (open: true, nouvelle date future) sans réponse : de nouveau en attente", () => {
    const closed = { ...poll([person("Lina", false)], "2026-10-15T09:00:00Z"), open: false };
    expect(isPending(closed, NOW)).toBe(false);
    const reopened = { ...poll([person("Lina", false)], "2026-10-22T09:00:00Z"), open: true };
    expect(isPending(reopened, NOW)).toBe(true);
    expect(isPending({ ...reopened, people: [person("Lina", true)] }, NOW)).toBe(false);
  });
  it("sondage clos : plus en attente, même sans réponse", () => {
    expect(isPending(poll([person("Lina", false)], "2026-10-15T09:00:00Z"), NOW)).toBe(false);
  });

  it("tri : après un entraînement en attente, avant les maillots", () => {
    const sorted = sortActions([laundry, poll([person("Lina", false)], "2099-01-01T00:00:00Z"), trainingAction, coachSummary]);
    expect(sorted.map((a) => a.type)).toEqual(["TRAINING_RESPONSE", "CLUB_POLL", "LAUNDRY_DUTY", "COACH_TRAINING_SUMMARY"]);
  });

  it("clos à la main, échéance dans le futur, sans réponse : pas « à faire » (sentinelle a)", () => {
    const closed = { ...poll([person("Lina", false), person("Adam", false)], "2099-01-01T00:00:00Z"), open: false };
    expect(isPollClosed(closed)).toBe(true);
    expect(isPending(closed, NOW)).toBe(false);
    expect([closed].filter((a) => isPending(a, NOW))).toHaveLength(0);
  });

  it("ouvert : comportement du lot 7a inchangé", () => {
    expect(isPollClosed(poll([person("Lina", false)]))).toBe(false);
    expect(isPending(poll([person("Lina", false)]), NOW)).toBe(true);
    expect(isPending(poll([person("Lina", false)], "2026-10-15T09:00:00Z"), NOW)).toBe(false);
  });

  it("tri : un sondage clos passe après une carte maillots et une carte coach", () => {
    const closed = { ...poll([person("Lina", false)], "2099-01-01T00:00:00Z"), open: false };
    const coachMatch = { type: "COACH_MATCH", match: { id: "m1" }, stage: "CONVOCATION_SENT", convocationCounts: null, laundryAssigned: true } as unknown as ActionCenterAction;
    const sorted = sortActions([closed, laundry, coachMatch, coachSummary]);
    expect(sorted.map((a) => a.type)).toEqual(["LAUNDRY_DUTY", "COACH_MATCH", "COACH_TRAINING_SUMMARY", "CLUB_POLL"]);
  });

  it("libellé des personnes : 1, 2 puis 3 prénoms", () => {
    expect(pollPeopleLabel([{ firstName: "Lina" }])).toBe("Lina");
    expect(pollPeopleLabel([{ firstName: "Lina" }, { firstName: "Adam" }])).toBe("Lina et Adam");
    expect(pollPeopleLabel([{ firstName: "Lina" }, { firstName: "Adam" }, { firstName: "Sami" }])).toBe("Lina, Adam et Sami");
  });
});

