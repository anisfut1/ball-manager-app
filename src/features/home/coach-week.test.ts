import { weekRangeLabel } from "./coach-week";

describe("semaine de la checklist", () => {
  it("affiche la semaine du lundi au dimanche", () => {
    expect(weekRangeLabel("2026-11-30")).toBe("du 30 nov. au 6 déc.");
    expect(weekRangeLabel("2026-12-28")).toBe("du 28 déc. au 3 janv.");
  });
});
