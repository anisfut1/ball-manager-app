import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { upcomingWeekendDays } from "./labels";
import { DateChooser, SlotChooser } from "./SlotPicker";

const AWAY = {
  matchType: "AWAY",
  rules: { earliestStart: null, latestStart: null, gridStart: "09:00", gridEnd: "18:00", durationMinutes: 120, slotStepMinutes: 60 },
  venues: [],
  awayCandidateStartTimes: [{ localStart: "14:00", localEnd: "16:00", startAt: "2027-01-09T13:00:00Z", endAt: "2027-01-09T15:00:00Z", available: true, conflicts: [], warnings: [] }],
};
const HOME = {
  matchType: "HOME",
  rules: { earliestStart: "09:00", latestStart: "18:00", gridStart: "09:00", gridEnd: "18:00", durationMinutes: 120, slotStepMinutes: 60 },
  venues: [{ venue: { id: "v1", name: "Gymnase Démo" }, existingMatches: [], pendingRequests: [], candidateStartTimes: [{ localStart: "14:00", localEnd: "16:00", startAt: "2027-01-09T13:00:00Z", endAt: "2027-01-09T15:00:00Z", available: true, conflicts: [], warnings: [] }] }],
  awayCandidateStartTimes: [],
};
let mockAvailability: unknown = AWAY;
beforeEach(() => {
  mockAvailability = AWAY;
});

jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => jest.requireActual("@/test-support/queries").queryResult(queryKey, { "derogation-availability": mockAvailability }),
}));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", timezone: "Europe/Paris" }) }));

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }) }));
beforeEach(() => {
  mockFontScale = 1;
});

describe("DateChooser : jours", () => {
  it("propose les week-ends à venir et transmet le jour touché", async () => {
    const onChange = jest.fn();
    const first = upcomingWeekendDays(new Date(), "Europe/Paris", 6)[0]!;
    await render(<DateChooser timezone="Europe/Paris" value={null} onChange={onChange} />);
    expect(screen.getByRole("button", { name: first.label, selected: false })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: first.label }));
    expect(onChange).toHaveBeenCalledWith(first.date);
  });
});

describe("SlotChooser : match à l'extérieur", () => {
  it("transmet l'heure touchée", async () => {
    const onChange = jest.fn();
    await render(<SlotChooser as="lic" matchId="m1" date="2027-01-09" timezone="Europe/Paris" venues={[]} value={null} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("button", { name: "14:00" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ localStart: "14:00", venueId: null }));
  });
});

describe("SlotPicker : hauteur des cases (US-02)", () => {
  it("jour : hauteur minimale de 72, sans hauteur fixe", async () => {
    const first = upcomingWeekendDays(new Date(), "Europe/Paris", 6)[0]!;
    await render(<DateChooser timezone="Europe/Paris" value={null} onChange={jest.fn()} />);
    for (const element of [screen.getByRole("button", { name: first.label })]) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(72);
      expect(style.height).toBeUndefined();
    }
  });
  it("heure à l'extérieur : hauteur minimale de 44, sans hauteur fixe", async () => {
    await render(<SlotChooser as="lic" matchId="m1" date="2027-01-09" timezone="Europe/Paris" venues={[]} value={null} onChange={jest.fn()} />);
    for (const element of [screen.getByRole("button", { name: "14:00" })]) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(44);
      expect(style.height).toBeUndefined();
    }
  });
});

describe("SlotChooser : grille des gymnases", () => {
  it("propose les créneaux du gymnase et transmet celui qui est touché", async () => {
    mockAvailability = HOME;
    const onChange = jest.fn();
    await render(<SlotChooser as="lic" matchId="m1" date="2027-01-09" timezone="Europe/Paris" venues={[]} value={null} onChange={onChange} />);
    await fireEvent.press(screen.getByRole("button", { name: /Gymnase Démo, 14:00 à 16:00, disponible/ }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ localStart: "14:00", venueId: "v1" }));
  });
});

describe("SlotChooser : grille à la taille du texte (US-04)", () => {
  /** Rend la grille à l'échelle donnée et relève la colonne des heures et le créneau de 14:00. */
  async function measure(fontScale: number) {
    mockFontScale = fontScale;
    mockAvailability = HOME;
    await render(<SlotChooser as="lic" matchId="m1" date="2027-01-09" timezone="Europe/Paris" venues={[]} value={null} onChange={jest.fn()} />);
    const hour = screen.getByText("14:00");
    const slot = screen.getByRole("button", { name: /14:00 à 16:00/ }).parent!;
    return {
      column: StyleSheet.flatten(hour.parent!.props.style),
      hourTop: StyleSheet.flatten(hour.props.style).top as number,
      slot: StyleSheet.flatten(slot.props.style),
    };
  }

  it.each([1, 1.6])("échelle %p : colonne et créneaux grandissent ensemble, 14:00 reste sur son heure", async (fontScale) => {
    const { column, hourTop, slot } = await measure(fontScale);
    const row = 48 * fontScale;
    expect(column.width).toBeCloseTo(48 * fontScale);
    expect(slot.height).toBeCloseTo(row - 4);
    // Grille de 09:00 : 14:00 est à 5 heures du haut. L'étiquette est remontée de 8 (qui suit le texte), le créneau descendu de 2.
    expect(hourTop).toBeCloseTo(5 * row - 8 * fontScale);
    expect((slot.top as number) - 2).toBeCloseTo(5 * row);
    // Fin de grille : 18:00 + la durée d'un match (120 min), soit 11 heures.
    expect(column.height).toBeCloseTo(11 * row);
  });
});
