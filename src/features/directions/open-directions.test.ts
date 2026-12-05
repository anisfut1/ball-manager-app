import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { openDirections } from "./open-directions";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

const URL = "https://waze.com/ul?q=12%20rue%20X&navigate=yes";
const openURL = jest.spyOn(Linking, "openURL");
const openBrowser = jest.mocked(WebBrowser.openBrowserAsync);

beforeEach(() => {
  openURL.mockReset().mockResolvedValue(true);
  openBrowser.mockReset();
});

describe("openDirections", () => {
  it("ouvre l'URL sans passer par le navigateur intégré", async () => {
    await openDirections(URL);
    expect(openURL).toHaveBeenCalledWith(URL);
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it("se replie sur le navigateur avec la même URL", async () => {
    openURL.mockRejectedValue(new Error("aucune app"));
    await openDirections(URL);
    expect(openBrowser).toHaveBeenCalledTimes(1);
    expect(openBrowser).toHaveBeenCalledWith(URL);
  });

  it("remonte l'erreur si le repli échoue aussi", async () => {
    openURL.mockRejectedValue(new Error("aucune app"));
    openBrowser.mockRejectedValue(new Error("pas de navigateur"));
    await expect(openDirections(URL)).rejects.toThrow("pas de navigateur");
  });
});
