import { Platform } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import SessionExpiredScreen from "@/app/session-expiree";
import type { ClubSession } from "@/auth/session-model";
import { DeleteAccountSection } from "@/features/account/DeleteAccountSection";
import { AdminLogin } from "@/features/admin/AdminLogin";

// Sur Android, aucun texte ne parle d'« iPhone » ; sur iPhone, les textes sont inchangés.
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
jest.mock("@/api/endpoints/admin", () => ({ adminSignIn: jest.fn() }));
let mockClubs: Record<string, ClubSession> = {};
jest.mock("@/auth/SessionProvider", () => ({ useSession: () => ({ state: { v: 1, active: null, clubs: mockClubs }, deleteAccount: jest.fn() }) }));

const base = { accentColor: null, timezone: "Europe/Paris", people: [], activeLicencieId: null };
const LINK_CLUB: ClubSession = { ...base, clubSlug: "club-a", clubName: "Club A", secret: "test-secret" };
const ACCOUNT_CLUB: ClubSession = { ...base, clubSlug: "club-b", clubName: "Club B", secret: "a.b.c", account: { refreshToken: "r", expiresAt: "2099-01-01T00:00:00.000Z", email: "parent@exemple.test" } };

const inSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{node}</SafeAreaProvider>
);

afterEach(() => jest.restoreAllMocks());

describe.each([
  ["ios", "cet iPhone"],
  ["android", "ce téléphone"],
] as const)("textes du téléphone sur %s", (os, phone) => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", os);
  });

  const expectNoIPhoneOnAndroid = () => {
    if (os === "android") expect(screen.queryByText(/iPhone|Apple/)).toBeNull();
  };

  it("session expirée", async () => {
    await render(inSafeArea(<SessionExpiredScreen />));
    expect(screen.getByText(`Ta connexion à Ball Manager n'est plus valable sur ${phone} (lien renouvelé par le club ou longue inactivité). Tes données ne sont pas perdues.`)).toBeTruthy();
    expectNoIPhoneOnAndroid();
  });

  it("connexion administrateur", async () => {
    await render(<AdminLogin clubSlug="club-a" clubName="Club A" />);
    expect(screen.getByText(`Réservée aux administrateurs de Club A. Connecte-toi avec ton compte du site ball-manager.fr (une seule fois sur ${phone}).`)).toBeTruthy();
    expectNoIPhoneOnAndroid();
  });

  async function openDeletion(...clubs: ClubSession[]) {
    mockClubs = Object.fromEntries(clubs.map((c) => [c.clubSlug, c]));
    await render(inSafeArea(<DeleteAccountSection />));
    await fireEvent.press(screen.getByRole("button", { name: "Supprimer mon compte" }));
  }

  it("suppression par lien personnel", async () => {
    await openDeletion(LINK_CLUB);
    expect(screen.getByText(`Cette action est définitive. Ton accès sera supprimé sur ${phone} et sur tous tes autres appareils.`)).toBeTruthy();
    expect(screen.getByText(`• Ton accès par lien personnel, sur ${phone} et sur tous tes autres appareils (et sur le web)`)).toBeTruthy();
    expectNoIPhoneOnAndroid();
  });

  it("suppression d'un compte", async () => {
    await openDeletion(ACCOUNT_CLUB);
    expect(screen.getByText(`Cette action est définitive. Ton compte sera supprimé sur ${phone} et sur tous tes autres appareils.`)).toBeTruthy();
    expectNoIPhoneOnAndroid();
  });
});
