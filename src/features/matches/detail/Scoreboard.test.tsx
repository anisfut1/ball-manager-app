import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Alert, StyleSheet } from "react-native";
import type { MatchDetailsDto } from "@/api/endpoints/teamLife";
import { colors, spacing } from "@/design";
import { contrastRatio } from "@/design/accent";
import { displayName } from "@/lib/display-name";
import { Scoreboard } from "./Scoreboard";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});

const VENUE = displayName("GYMNASE DEMO");
const ADDRESS = "1 rue X";
const team = { name: "Club Démo", logoName: "Club Démo", logoUrl: null, isClub: true };
const board = (venueAddress: string | null, venueLabel: string | null = "GYMNASE DEMO") => (
  <Scoreboard match={{ venueLabel, venueAddress, scoreHome: null, scoreAway: null, matchDatetime: null, status: "scheduled", isHome: true } as MatchDetailsDto} home={team} away={team} />
);
const pins = () => screen.queryAllByTestId("icon-location-outline", { includeHiddenElements: true });
const styleOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);

afterEach(() => jest.restoreAllMocks());

describe("Tableau de marque : lieu", () => {
  it("avec adresse : lien d'itinéraire, une seule épingle", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    await render(board(ADDRESS));
    const link = screen.getByRole("link", { name: `Itinéraire vers ${VENUE}` });
    expect(pins()).toHaveLength(1);
    expect(within(link).getByTestId("icon-location-outline", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(VENUE).props.numberOfLines).toBe(2);
    await fireEvent.press(link);
    expect(alert).toHaveBeenCalledWith("Itinéraire", ADDRESS, expect.any(Array));
  });

  it("avec adresse : texte et épingle lisibles sur le fond sombre", async () => {
    await render(board(ADDRESS));
    const { color, textDecorationLine } = styleOf(VENUE);
    expect(contrastRatio(color as string, colors.night)).toBeGreaterThanOrEqual(4.5);
    expect(textDecorationLine).toBe("underline");
    expect(pins()[0]!.props).toMatchObject({ color, size: 15 });
  });

  it.each([
    ["avec libellé", "GYMNASE DEMO", VENUE],
    ["sans libellé", null, "Lieu à confirmer"],
  ])("sans adresse, %s : épingle grise, aucun lien, rendu actuel", async (_, label, text) => {
    await render(board(null, label));
    expect(screen.queryByRole("link")).toBeNull();
    expect(pins()).toHaveLength(1);
    expect(pins()[0]!.props).toMatchObject({ color: colors.nightMuted, size: 15 });
    expect(styleOf(text).color).toBe(colors.nightMuted);
    expect(screen.getByText(text).props.numberOfLines).toBe(2);
    expect(StyleSheet.flatten(screen.getByText(text).parent!.props.style)).toMatchObject({ flexDirection: "row", alignItems: "center", gap: spacing.sm });
  });

  it("sans libellé mais avec adresse : l'adresse sert de lien", async () => {
    await render(board(ADDRESS, null));
    expect(screen.getByRole("link", { name: `Itinéraire vers ${ADDRESS}` })).toBeTruthy();
    expect(screen.queryByText("Lieu à confirmer")).toBeNull();
  });
});
