import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Alert, Linking, Platform, StyleSheet, type AlertButton } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { colors } from "@/design";
import { GymAddressLink } from "./GymAddressLink";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
// La vraie icône ne rend rien d'observable tant que sa police n'est pas chargée.
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});

const ADDRESS = "12 rue X, 34200 Sète";
const LABEL = "Gymnase Démo";
let alert: jest.SpyInstance;
let openURL: jest.SpyInstance;
const openBrowser = jest.mocked(WebBrowser.openBrowserAsync);

beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  openBrowser.mockReset();
});
afterEach(() => jest.restoreAllMocks());

const pins = () => screen.queryAllByTestId("icon-location-outline", { includeHiddenElements: true });
const buttons = () => alert.mock.calls[0]![2] as AlertButton[];

describe("GymAddressLink", () => {
  it.each([null, undefined, "", "   "])("sans adresse (%p) : épingle grise et texte, aucun lien", async (address) => {
    await render(<GymAddressLink label={LABEL} address={address} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(LABEL)).toBeTruthy();
    expect(pins()).toHaveLength(1);
    expect(pins()[0]!.props).toMatchObject({ size: 14, color: colors.muted });
  });

  it.each([null, undefined, "", "   "])("ne rend rien sans libellé ni adresse (%p)", async (empty) => {
    await render(<GymAddressLink label={empty} address={empty} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("avec adresse : l'épingle est dans le lien, à sa couleur, et le toucher ouvre le choix", async () => {
    await render(<GymAddressLink label={LABEL} address={ADDRESS} />);
    const link = screen.getByRole("link");
    const pin = within(link).getByTestId("icon-location-outline", { includeHiddenElements: true });
    expect(pins()).toHaveLength(1);
    expect(pin.props.size).toBe(14);
    expect(pin.props.color).toBe(StyleSheet.flatten(screen.getByText(LABEL).props.style).color);
    await fireEvent.press(pin);
    expect(alert).toHaveBeenCalledWith("Itinéraire", ADDRESS, expect.any(Array));
  });

  it.each([ADDRESS, null])("exclut l'épingle de l'accessibilité (adresse %p)", async (address) => {
    await render(<GymAddressLink label={LABEL} address={address} />);
    expect(screen.queryByTestId("icon-location-outline")).toBeNull();
    expect(pins()[0]!.props).toMatchObject({ accessible: false, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" });
  });

  it("affiche le libellé mais lance l'itinéraire vers l'adresse seule", async () => {
    const address = "SENTINELLE-ADRESSE 1 rue X";
    await render(<GymAddressLink label="SENTINELLE-LIBELLE" address={address} />);
    expect(screen.getByText("SENTINELLE-LIBELLE")).toBeTruthy();
    expect(screen.queryByText(address)).toBeNull();
    await fireEvent.press(screen.getByRole("link"));
    expect(alert).toHaveBeenCalledWith("Itinéraire", address, expect.any(Array));
    buttons().find((b) => b.text === "Waze")!.onPress!();
    expect(openURL).toHaveBeenCalledWith(`https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`);
    expect(openURL).not.toHaveBeenCalledWith(expect.stringContaining("SENTINELLE-LIBELLE"));
  });

  it("transmet numberOfLines au texte", async () => {
    await render(<GymAddressLink label={LABEL} address={ADDRESS} numberOfLines={1} />);
    expect(screen.getByText(LABEL).props.numberOfLines).toBe(1);
  });

  it.each([
    ["ios", "Choisir Plans, Google Maps ou Waze", ["Plans", "Google Maps", "Waze", "Annuler"]],
    ["android", "Choisir Google Maps ou Waze", ["Google Maps", "Waze", "Annuler"]],
  ] as const)("%s : lien accessible et choix de l'application", async (os, hint, labels) => {
    jest.replaceProperty(Platform, "OS", os);
    await render(<GymAddressLink label={LABEL} address={ADDRESS} />);
    const link = screen.getByRole("link", { name: `Itinéraire vers ${LABEL}` });
    expect(link.props.accessibilityHint).toBe(hint);
    expect(screen.getByText(LABEL)).toBeTruthy();
    await fireEvent.press(link);
    expect(alert).toHaveBeenCalledWith("Itinéraire", ADDRESS, expect.any(Array));
    expect(buttons().map((b) => b.text)).toEqual(labels);
    expect(buttons().at(-1)!.style).toBe("cancel");
  });

  it("ouvre Waze avec l'URL exacte", async () => {
    await render(<GymAddressLink label={LABEL} address={ADDRESS} />);
    await fireEvent.press(screen.getByRole("link"));
    buttons().find((b) => b.text === "Waze")!.onPress!();
    expect(openURL).toHaveBeenCalledWith("https://waze.com/ul?q=12%20rue%20X%2C%2034200%20S%C3%A8te&navigate=yes");
  });

  it("prévient si ni l'application ni le navigateur ne s'ouvrent", async () => {
    openURL.mockRejectedValue(new Error("aucune app"));
    openBrowser.mockRejectedValue(new Error("pas de navigateur"));
    await render(<GymAddressLink label={LABEL} address={ADDRESS} />);
    await fireEvent.press(screen.getByRole("link"));
    buttons().find((b) => b.text === "Waze")!.onPress!();
    await new Promise((resolve) => setImmediate(resolve));
    expect(alert).toHaveBeenLastCalledWith("Impossible d'ouvrir l'itinéraire", "Une erreur inattendue est survenue. Réessaie.");
  });
});
