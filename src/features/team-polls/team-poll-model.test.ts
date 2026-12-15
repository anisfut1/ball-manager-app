import type { TeamPollSummary } from "@/api/endpoints/teamPolls";
import { remindState } from "@/features/reminders/reminder-model";
import { CLOSE_PRESETS, closesAtFrom, deadlineLabel, DEFAULT_PRESET, initialDraft, pollsOfTeam, toCreateBody, validateDraft, type TeamPollDraft } from "./team-poll-model";

const NOW = new Date("2026-12-14T10:00:00Z");
const draft = (over: Partial<TeamPollDraft> = {}): TeamPollDraft => ({ ...initialDraft("t1"), title: "Tournoi de Noël", question: "Quel jour ?", options: ["Samedi", "Dimanche"], ...over });

describe("échéance rapide", () => {
  it.each([
    ["24h", "2026-12-15T10:00:00.000Z"],
    ["3d", "2026-12-17T10:00:00.000Z"],
    ["1w", "2026-12-21T10:00:00.000Z"],
    ["2w", "2026-12-28T10:00:00.000Z"],
  ] as const)("%s", (preset, iso) => expect(closesAtFrom(preset, NOW)).toBe(iso));

  it("3 jours par défaut, 4 choix dans l'ordre de la maquette", () => {
    expect(DEFAULT_PRESET).toBe("3d");
    expect(CLOSE_PRESETS.map((p) => p.label)).toEqual(["24 h", "3 jours", "1 semaine", "2 semaines"]);
  });
});

describe("validateDraft", () => {
  it("un brouillon correct n'a aucune erreur", () => expect(validateDraft(draft())).toEqual([]));
  it("question vide ou d'espaces", () => {
    expect(validateDraft(draft({ question: "" }))).toHaveLength(1);
    expect(validateDraft(draft({ question: "   " }))).toHaveLength(1);
  });
  it("question de plus de 200 caractères (200 passe)", () => {
    expect(validateDraft(draft({ question: "a".repeat(200) }))).toEqual([]);
    expect(validateDraft(draft({ question: "a".repeat(201) }))).toEqual(["La question fait 200 caractères au plus."]);
  });
  it("un seul choix", () => expect(validateDraft(draft({ options: ["Samedi"] }))).toEqual(["Il faut au moins 2 choix."]));
  it("21 choix (20 passent)", () => {
    expect(validateDraft(draft({ options: Array.from({ length: 20 }, (_, i) => `c${i}`) }))).toEqual([]);
    expect(validateDraft(draft({ options: Array.from({ length: 21 }, (_, i) => `c${i}`) }))).toEqual(["20 choix au plus."]);
  });
  it("choix vide", () => expect(validateDraft(draft({ options: ["Samedi", "  "] }))).toEqual(["Un choix est vide."]));
  it("choix trop long", () => expect(validateDraft(draft({ options: ["a".repeat(121), "b"] }))).toEqual(["Un choix fait 120 caractères au plus."]));
  it("doublon, sans tenir compte de la casse ni des espaces", () => expect(validateDraft(draft({ options: ["Samedi", " samedi "] }))).toEqual(["Deux choix sont identiques."]));
  it("texte libre : aucun choix requis, même si la liste est vide ou incomplète", () => {
    expect(validateDraft(draft({ answerType: "text", options: [] }))).toEqual([]);
    expect(validateDraft(draft({ answerType: "text", options: ["", ""] }))).toEqual([]);
  });
  it("aucune équipe", () => expect(validateDraft(draft({ teamIds: [] }))).toEqual(["Choisis au moins une équipe."]));
  it("plus de 20 équipes", () => expect(validateDraft(draft({ teamIds: Array.from({ length: 21 }, (_, i) => `t${i}`) }))).toEqual(["20 équipes au plus."]));
});

describe("titre", () => {
  it("vide ou d'espaces : « Donne un titre au sondage. »", () => {
    expect(validateDraft(draft({ title: "" }))).toEqual(["Donne un titre au sondage."]);
    expect(validateDraft(draft({ title: "   " }))).toEqual(["Donne un titre au sondage."]);
  });
  it("80 caractères passent, 81 non", () => {
    expect(validateDraft(draft({ title: "a".repeat(80) }))).toEqual([]);
    expect(validateDraft(draft({ title: "a".repeat(81) }))).toEqual(["Le titre fait 80 caractères au plus."]);
  });
  it("sentinelle : sans titre valide, aucun corps (donc aucun envoi)", () => {
    expect(toCreateBody(draft({ title: "  " }), ["lina"], NOW)).toBeNull();
  });
});

describe("date de fin du brouillon", () => {
  it("autre date dans le futur : envoyée telle quelle", () => {
    const body = toCreateBody(draft({ close: { choice: "custom", customAt: "2026-12-22T18:00:00.000Z" } }), ["lina"], NOW);
    expect(body).toMatchObject({ closesAt: "2026-12-22T18:00:00.000Z" });
  });
  it("autre date passée ou absente : refusée", () => {
    expect(validateDraft(draft({ close: { choice: "custom", customAt: "2026-12-14T09:00:00.000Z" } }), NOW)).toEqual(["Choisis une date dans le futur."]);
    expect(validateDraft(draft({ close: { choice: "custom", customAt: null } }), NOW)).toEqual(["Choisis une date de fin."]);
    expect(toCreateBody(draft({ close: { choice: "custom", customAt: "2026-12-14T09:00:00.000Z" } }), ["lina"], NOW)).toBeNull();
  });
});

describe("toCreateBody", () => {
  it("choix unique : libellés nettoyés, tokens de toutes les personnes, visibilité staff", () => {
    expect(toCreateBody(draft({ title: "  Tournoi de Noël  ", question: "  Quel jour ?  ", options: [" Samedi ", "Dimanche  "] }), ["lina", "adam"], NOW)).toEqual({
      title: "Tournoi de Noël",
      question: "Quel jour ?",
      answerType: "single",
      options: ["Samedi", "Dimanche"],
      closesAt: "2026-12-17T10:00:00.000Z",
      teamIds: ["t1"],
      resultsVisibility: "staff",
      autoRemind: true,
      tokens: ["as:lina", "as:adam"],
    });
  });
  it("texte libre : pas d'`options`", () => {
    const body = toCreateBody(draft({ answerType: "text", options: ["x", "y"] }), ["lina"], NOW);
    expect(body).not.toHaveProperty("options");
  });
  it("interrupteurs : résultats visibles et relance éteinte", () => {
    const body = toCreateBody(draft({ playersSeeResults: true, autoRemind: false, close: { choice: "1w", customAt: null } }), ["lina"], NOW);
    expect(body).toMatchObject({ resultsVisibility: "respondents", autoRemind: false, closesAt: "2026-12-21T10:00:00.000Z" });
  });
});

const poll = (id: string, teamIds: string[], over: Partial<TeamPollSummary> = {}): TeamPollSummary => ({
  id, title: null, question: id, answerType: "single", status: "sent", open: true, closesAt: "2026-12-20T18:00:00Z", closedAt: null, sentAt: "2026-12-10T10:00:00Z",
  teams: teamIds.map((t) => ({ id: t, name: t })), targeted: 10, reachable: 9, answered: 4, noResponse: 5, ...over,
});

describe("pollsOfTeam", () => {
  it("garde les sondages qui visent l'équipe, dans l'ordre du back", () => {
    const list = [poll("a", ["t1"]), poll("b", ["t2"]), poll("c", ["t2", "t1"])];
    expect(pollsOfTeam(list, "t1").map((p) => p.id)).toEqual(["a", "c"]);
    expect(pollsOfTeam(list, "t9")).toEqual([]);
  });
});

describe("deadlineLabel", () => {
  it("ouvert : « Jusqu'à … »", () => expect(deadlineLabel(poll("a", ["t1"], { closesAt: "2026-12-15T18:00:00Z" }), "Europe/Paris", NOW)).toBe("Jusqu'à demain · 19:00"));
  it("clos : « Clos … » depuis closedAt", () => expect(deadlineLabel(poll("a", ["t1"], { open: false, status: "closed", closedAt: "2026-12-13T09:00:00Z" }), "Europe/Paris", NOW)).toBe("Clos dim. 13 déc."));
  it("clos aujourd'hui", () => expect(deadlineLabel(poll("a", ["t1"], { open: false, status: "closed", closedAt: "2026-12-14T08:00:00Z" }), "Europe/Paris", NOW)).toBe("Clos aujourd'hui"));
});

describe("remindState", () => {
  const ok = { used: 1, max: 3, nextAllowedAt: null };
  const totals = { noResponse: 4 };
  it("possible", () => expect(remindState(ok, totals, true, NOW)).toEqual({ canRemind: true, reason: null }));
  it("sondage clos", () => expect(remindState(ok, totals, false, NOW)).toEqual({ canRemind: false, reason: "closed" }));
  it("personne à relancer", () => expect(remindState(ok, { noResponse: 0 }, true, NOW)).toEqual({ canRemind: false, reason: "nobody" }));
  it("limite atteinte", () => expect(remindState({ ...ok, used: 3 }, totals, true, NOW)).toEqual({ canRemind: false, reason: "limit" }));
  it("trop tôt", () => expect(remindState({ ...ok, nextAllowedAt: "2026-12-14T20:00:00Z" }, totals, true, NOW)).toEqual({ canRemind: false, reason: "too_soon" }));
  it("prochaine date passée : possible", () => expect(remindState({ ...ok, nextAllowedAt: "2026-12-14T09:00:00Z" }, totals, true, NOW)).toEqual({ canRemind: true, reason: null }));
});
