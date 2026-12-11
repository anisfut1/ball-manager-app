import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, Linking, Platform, Share, type AlertButton } from "react-native";
import { AddToCalendarButton } from "./AddToCalendarButton";
import { buildTeamCalendarLinks } from "./build-team-calendar-links";

jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return { Ionicons: (props: { name: string }) => <Text {...props} testID={`icon-${props.name}`} /> };
});

const links = buildTeamCalendarLinks({ apiBaseUrl: "https://api.example.test", clubSlug: "club-demo", teamId: "t1", calendarName: "Club Démo — U15F" });
let alert: jest.SpyInstance;
let openURL: jest.SpyInstance;
let share: jest.SpyInstance;
let canOpenURL: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  canOpenURL = jest.spyOn(Linking, "canOpenURL").mockResolvedValue(true);
  share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
});
afterEach(() => jest.restoreAllMocks());

const buttons = () => alert.mock.calls[0]![2] as AlertButton[];
const press = async (text: string) => {
  await fireEvent.press(screen.getByRole("button", { name: /Ajouter les matchs de U15F à mon agenda/ }));
  await buttons().find((b) => b.text === text)!.onPress!();
};

describe("AddToCalendarButton", () => {
  it("affiche le bouton accessible et la ligne d'aide", async () => {
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    expect(screen.getByRole("button", { name: "Ajouter les matchs de U15F à mon agenda" })).toBeTruthy();
    expect(screen.getByText("Ajouter à mon agenda")).toBeTruthy();
    expect(screen.getByText("La mise à jour peut prendre quelques heures selon votre agenda.")).toBeTruthy();
  });

  it("iOS : 4 entrées dans l'ordre, puis Annuler", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await fireEvent.press(screen.getByRole("button"));
    expect(buttons().map((b) => b.text)).toEqual(["Apple Calendrier", "Google Agenda", "Outlook", "Partager le lien", "Annuler"]);
    expect(buttons().at(-1)!.style).toBe("cancel");
  });

  it("iOS : « Apple Calendrier » ouvre le lien webcal", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await press("Apple Calendrier");
    expect(openURL).toHaveBeenCalledWith(links.webcalUrl);
    expect(links.webcalUrl.startsWith("webcal://")).toBe(true);
  });

  it("Android : 3 entrées, aucune entrée Apple (le menu tient en 3 boutons)", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await fireEvent.press(screen.getByRole("button"));
    expect(buttons().map((b) => b.text)).toEqual(["Google Agenda", "Outlook", "Partager le lien"]);
    expect(alert.mock.calls[0]![3]).toEqual({ cancelable: true });
  });

  it.each([
    ["Google Agenda", () => links.googleUrl],
    ["Outlook", () => links.outlookUrl],
  ])("« %s » ouvre la bonne URL", async (label, url) => {
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await press(label);
    expect(openURL).toHaveBeenCalledWith(url());
    expect(share).not.toHaveBeenCalled();
  });

  it("« Partager le lien » partage l'URL https du flux", async () => {
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await press("Partager le lien");
    expect(share).toHaveBeenCalledWith({ message: links.httpsUrl });
    expect(openURL).not.toHaveBeenCalled();
  });

  it("échec d'ouverture : message d'erreur, pas de crash", async () => {
    openURL.mockRejectedValue(new Error("no handler"));
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await press("Google Agenda");
    expect(alert).toHaveBeenLastCalledWith("Impossible d'ajouter l'agenda", "Une erreur inattendue est survenue. Réessaie.");
  });

  it("échec du partage : message d'erreur, pas de crash", async () => {
    share.mockRejectedValue(new Error("boom"));
    await render(<AddToCalendarButton links={links} teamName="U15F" />);
    await press("Partager le lien");
    expect(alert).toHaveBeenLastCalledWith("Impossible d'ajouter l'agenda", expect.any(String));
  });

  it("n'appelle jamais Linking.canOpenURL", async () => {
    for (const label of ["Google Agenda", "Outlook"]) {
      alert.mockClear();
      const view = await render(<AddToCalendarButton links={links} teamName="U15F" />);
      await press(label);
      view.unmount();
    }
    expect(canOpenURL).not.toHaveBeenCalled();
  });
});
