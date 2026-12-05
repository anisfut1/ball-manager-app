import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, Linking, Platform, type AlertButton } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { GymAddressLink } from "./GymAddressLink";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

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

const buttons = () => alert.mock.calls[0]![2] as AlertButton[];

describe("GymAddressLink", () => {
  it.each([null, undefined, "", "   "])("ne rend aucun lien sans adresse (%p)", async (address) => {
    await render(<GymAddressLink label={LABEL} address={address} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.toJSON()).toBeNull();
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
