import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ProfileScreen from "@/app/(app)/profil";
import { PushInvite } from "@/features/home/PushInvite";
import { pushPermission, sendPushTest } from "./registration";

/** Textes des notifications : « iPhone », « Apple » et « Réglages » seulement sur iOS. */
jest.mock("./registration", () => ({ pushPermission: jest.fn(), enablePush: jest.fn(async () => "granted"), sendPushTest: jest.fn() }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-application", () => ({ nativeApplicationVersion: "1.0.8", nativeBuildVersion: "1" }));
const mockClub = { clubSlug: "club-a", clubName: "Club A", accentColor: null, timezone: "Europe/Paris", secret: "bmd_secret-factice", people: [], activeLicencieId: null };
const mockClubs = { "club-a": mockClub };
jest.mock("@/auth/SessionProvider", () => ({
  useActiveClub: () => mockClub,
  useSession: () => ({ state: { v: 1, active: "club-a", clubs: mockClubs }, person: null, setActivePerson: jest.fn(), logout: jest.fn() }),
}));
jest.mock("@/club/CurrentClubProvider", () => ({ useCurrentClubState: () => ({ chooseClub: jest.fn() }) }));
jest.mock("@/features/roles/useRoles", () => ({ useRoles: () => ({ roles: { memberTeams: [], isCoach: false, canManageTables: false, canManageDerogations: false, canCreateDerogations: false, isClubAdmin: false } }) }));
jest.mock("@/features/admin/useAdminSession", () => ({ useAdminSession: () => ({ status: "signed-out" }) }));
jest.mock("@/features/account/DeleteAccountSection", () => ({ DeleteAccountSection: () => null }));
jest.mock("@/features/accounts/AccountSection", () => ({ AccountSection: () => null }));
jest.mock("@/features/home/ClubHeader", () => ({ ClubHeader: () => null }));

const inSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{node}</SafeAreaProvider>
);

const TEXTS = {
  ios: {
    sent: "Notification envoyée : elle doit arriver sur cet iPhone dans quelques secondes.",
    not_configured: "Le serveur n'a pas encore la clé de notifications Apple : rien ne peut partir pour l'instant.",
    no_token: "Cet iPhone n'est pas encore enregistré pour les notifications. Réessaie dans un instant.",
    failed: "Apple a refusé l'envoi (raison-test).",
    profileDenied: "Les notifications sont désactivées pour Ball Manager dans les réglages de l'iPhone.",
    profileButton: "Ouvrir les réglages",
    inviteDenied: "Les notifications sont coupées pour Ball Manager. Active-les dans les Réglages pour recevoir tes convocations, rappels et changements de match.",
    inviteButton: "Ouvrir les Réglages",
  },
  android: {
    sent: "Notification envoyée : elle doit arriver sur ce téléphone dans quelques secondes.",
    not_configured: "Le serveur n'est pas encore configuré pour les notifications Android : rien ne peut partir pour l'instant.",
    no_token: "Ce téléphone n'est pas encore enregistré pour les notifications. Réessaie dans un instant.",
    failed: "Google a refusé l'envoi (raison-test).",
    profileDenied: "Les notifications sont désactivées pour Ball Manager dans les paramètres du téléphone.",
    profileButton: "Ouvrir les paramètres",
    inviteDenied: "Les notifications sont coupées pour Ball Manager. Active-les dans les Paramètres pour recevoir tes convocations, rappels et changements de match.",
    inviteButton: "Ouvrir les Paramètres",
  },
} as const;

afterEach(() => jest.restoreAllMocks());

describe.each(["ios", "android"] as const)("textes des notifications sur %s", (os) => {
  const texts = TEXTS[os];
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", os);
    jest.mocked(pushPermission).mockResolvedValue("granted");
  });

  it.each(["sent", "not_configured", "no_token", "failed"] as const)("profil, test « %s »", async (status) => {
    jest.mocked(sendPushTest).mockResolvedValue({ status, reason: status === "failed" ? "raison-test" : null });
    await render(inSafeArea(<ProfileScreen />));
    const button = await screen.findByRole("button", { name: "Envoyer une notification de test" });
    await act(async () => void fireEvent.press(button));
    expect(await screen.findByText(texts[status])).toBeTruthy();
  });

  it("profil, notifications refusées", async () => {
    jest.mocked(pushPermission).mockResolvedValue("denied");
    await render(inSafeArea(<ProfileScreen />));
    expect(await screen.findByText(texts.profileDenied)).toBeTruthy();
    expect(screen.getByRole("button", { name: texts.profileButton })).toBeTruthy();
  });

  it("carte d'accueil, notifications refusées", async () => {
    jest.mocked(pushPermission).mockResolvedValue("denied");
    await render(<PushInvite />);
    expect(await screen.findByText(texts.inviteDenied)).toBeTruthy();
    expect(screen.getByRole("button", { name: texts.inviteButton })).toBeTruthy();
  });
});
