import { closeDateIssue, closesAtFrom, closeValueIssue, formatCloseDate, mergeDateAndTime, NO_CLOSE, pickerStart, resolveClosesAt } from "./close-date";

const NOW = new Date("2026-12-14T10:00:00Z");

describe("date de fin", () => {
  it("raccourci : maintenant + durée", () => expect(resolveClosesAt({ choice: "1w", customAt: null }, NOW)).toBe("2026-12-21T10:00:00.000Z"));
  it("rien choisi : null", () => expect(resolveClosesAt(NO_CLOSE, NOW)).toBeNull());
  it("autre date future : renvoyée ; passée ou absente : null", () => {
    expect(resolveClosesAt({ choice: "custom", customAt: "2026-12-20T10:00:00.000Z" }, NOW)).toBe("2026-12-20T10:00:00.000Z");
    expect(resolveClosesAt({ choice: "custom", customAt: "2026-12-13T10:00:00.000Z" }, NOW)).toBeNull();
    expect(resolveClosesAt({ choice: "custom", customAt: null }, NOW)).toBeNull();
  });
  it("messages", () => {
    expect(closeDateIssue("2026-12-14T10:00:00.000Z", NOW)).toBe("Choisis une date dans le futur.");
    expect(closeDateIssue("2026-12-14T10:00:01.000Z", NOW)).toBeNull();
    expect(closeValueIssue(NO_CLOSE, NOW)).toBe("Choisis une date de fin.");
    expect(closeValueIssue({ choice: "3d", customAt: null }, NOW)).toBeNull();
  });
  it("le sélecteur commence à maintenant + 1 h, ou à la date déjà choisie si elle est future", () => {
    expect(pickerStart(null, NOW).toISOString()).toBe("2026-12-14T11:00:00.000Z");
    expect(pickerStart("2026-12-20T10:00:00.000Z", NOW).toISOString()).toBe("2026-12-20T10:00:00.000Z");
    expect(pickerStart("2026-12-01T10:00:00.000Z", NOW).toISOString()).toBe("2026-12-14T11:00:00.000Z");
  });
  it("Android : jour de l'étape « date », heure de l'étape « heure », secondes à zéro", () => {
    const merged = mergeDateAndTime(new Date(2026, 11, 22, 3, 15, 40), new Date(2026, 0, 1, 19, 30, 12));
    expect(merged.getTime()).toBe(new Date(2026, 11, 22, 19, 30, 0, 0).getTime());
  });
  it("affichage dans le fuseau du club", () => expect(formatCloseDate("2026-12-22T18:00:00Z", "Europe/Paris")).toBe("mar. 22 déc. · 19:00"));
  it("closesAtFrom reste exporté", () => expect(closesAtFrom("24h", NOW)).toBe("2026-12-15T10:00:00.000Z"));
});
