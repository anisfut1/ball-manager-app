import { canReopen, reopenChoice, reopenRequest } from "./reopen-model";
import { NO_CLOSE } from "@/features/polls/close-date";

const NOW = new Date("2026-12-14T10:00:00Z");
const future = { closesAt: "2026-12-15T18:00:00Z" };
const past = { closesAt: "2026-12-10T18:00:00Z" };

describe("canReopen", () => {
  it("clos ou échu : oui ; ouvert : non ; brouillon : non", () => {
    expect(canReopen({ open: false, status: "closed" })).toBe(true);
    expect(canReopen({ open: false, status: "sent" })).toBe(true);
    expect(canReopen({ open: true, status: "sent" })).toBe(false);
    expect(canReopen({ open: false, status: "draft" })).toBe(false);
  });
});

describe("reopenChoice", () => {
  it("date d'origine future : on peut la garder, libellé en clair", () => {
    expect(reopenChoice(future, NOW, "Europe/Paris")).toEqual({ canKeep: true, keepLabel: "Garder la date de fin (demain · 19:00)" });
  });
  it("date d'origine passée : pas de « garder »", () => expect(reopenChoice(past, NOW).canKeep).toBe(false));
});

describe("reopenRequest", () => {
  it("garder (futur) : aucun closesAt", () => expect(reopenRequest(future, { keep: true, close: NO_CLOSE }, NOW)).toEqual({}));
  it("nouvelle date : closesAt", () => {
    expect(reopenRequest(future, { keep: false, close: { choice: "custom", customAt: "2026-12-20T10:00:00.000Z" } }, NOW)).toEqual({ closesAt: "2026-12-20T10:00:00.000Z" });
  });
  it("date d'origine passée : « garder » ne compte pas, choix obligatoire", () => {
    expect(reopenRequest(past, { keep: true, close: NO_CLOSE }, NOW)).toBeNull();
    expect(reopenRequest(past, { keep: true, close: { choice: "3d", customAt: null } }, NOW)).toEqual({ closesAt: "2026-12-17T10:00:00.000Z" });
  });
  it("nouvelle date passée : invalide", () => {
    expect(reopenRequest(future, { keep: false, close: { choice: "custom", customAt: "2026-12-01T10:00:00.000Z" } }, NOW)).toBeNull();
  });
});
