import { fireEvent, render, screen } from "@testing-library/react-native";
import { MatchesView } from "./MatchesView";

/** Un samedi dans 2 à 3 semaines, 12:00 heure de Paris (11:00 UTC en hiver, 10:00 en été : midi reste le même jour). */
function futureSaturday(): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14 + ((6 - d.getUTCDay() + 7) % 7));
  d.setUTCHours(11, 0, 0, 0);
  return d;
}
const mockSaturday = futureSaturday();
const mockSunday = new Date(mockSaturday.getTime() + 24 * 3600_000);
const mockMatch = (id: string, at: Date, opponentName: string) => ({
  id,
  numero: id,
  journee: "9",
  matchDatetime: at.toISOString(),
  isHome: true,
  teamName: "U11 1 M",
  competitionName: "Départementale masculine U11",
  categoryLabel: "U11M",
  opponentName,
  opponentLogoUrl: null,
  venueLabel: "GYMNASE MAURICE CLAVEL",
  scoreHome: null,
  scoreAway: null,
  status: "scheduled",
  emarqueStatus: "pending",
  derogationStatus: null,
});

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) =>
    jest.requireActual("@/test-support/queries").queryResult(queryKey, { "season-matches": { teams: [], matches: [mockMatch("a", mockSaturday, "St Gely"), mockMatch("b", mockSunday, "Lunel")] } }),
}));
jest.mock("./useClubInfo", () => ({ useClubInfo: () => ({ slug: "club-demo", name: "Club Démo", logoUrl: null, accentColor: null, timezone: "Europe/Paris" }) }));

describe("MatchesView : jours du week-end (retour du club 2026-12-08)", () => {
  it("affiche le samedi puis le dimanche dans la salle, comme le web", async () => {
    await render(<MatchesView />);
    await fireEvent.press(screen.getByRole("button", { name: "À venir" }));
    const label = (d: Date) => {
      const text = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
      return text.charAt(0).toUpperCase() + text.slice(1);
    };
    expect(screen.getByText(label(mockSaturday))).toBeTruthy();
    expect(screen.getByText(label(mockSunday))).toBeTruthy();
  });
});
