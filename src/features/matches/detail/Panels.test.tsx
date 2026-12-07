import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { MatchDetailsDto } from "@/api/endpoints/teamLife";
import { InformationsPanel } from "./Panels";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});

const pins = () => screen.queryAllByTestId("icon-location-outline", { includeHiddenElements: true });
const VENUE = "GYMNASE DEMO";
const team = { name: "Club Démo", logoName: "Club Démo", logoUrl: null, isClub: true };
const match = (venueAddress?: string | null, venueLabel: string | null = VENUE) =>
  ({ numero: "1", journee: "3", venueLabel, venueAddress, scoreHome: null, scoreAway: null, status: "scheduled" }) as MatchDetailsDto;
const panel = (venueAddress?: string | null, venueLabel?: string | null) => <InformationsPanel match={match(venueAddress, venueLabel)} home={team} away={team} />;

describe("InformationsPanel : lieu", () => {
  it("rend le lieu cliquable quand l'adresse existe", async () => {
    await render(panel("1 rue X"));
    expect(screen.getByRole("link", { name: `Itinéraire vers ${VENUE}` })).toBeTruthy();
    expect(screen.getByText(VENUE)).toBeTruthy();
    expect(screen.queryByText("1 rue X")).toBeNull();
    expect(pins()).toHaveLength(1);
  });

  it("affiche l'adresse comme lien quand le libellé manque", async () => {
    await render(panel("1 rue X", null));
    expect(screen.getByRole("link", { name: "Itinéraire vers 1 rue X" })).toBeTruthy();
    expect(screen.getByText("1 rue X")).toBeTruthy();
    expect(screen.queryByText("À confirmer")).toBeNull();
  });

  it("garde « À confirmer », non cliquable, sans libellé ni adresse", async () => {
    await render(panel(null, null));
    expect(screen.getByText("À confirmer")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(pins()).toHaveLength(0);
  });

  it.each([null, undefined, "", "   "])("garde le texte actuel sans adresse (%p)", async (address) => {
    await render(panel(address));
    expect(screen.queryByRole("link")).toBeNull();
    // Même style que les autres valeurs du tableau.
    expect(StyleSheet.flatten(screen.getByText(VENUE).props.style)).toMatchObject(StyleSheet.flatten(screen.getByText("3").props.style));
    expect(pins()).toHaveLength(1);
  });
});
