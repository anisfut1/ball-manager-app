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
