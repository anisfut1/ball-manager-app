import * as WebBrowser from "expo-web-browser";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccountSignIn } from "@/features/accounts/AccountSignIn";
import { LicensedAccountPending } from "@/features/licensed-access/LicensedAccessSuccess";

// Compte sans licencié actif : aucune session, donc aucun profil. La suppression passe par le site.
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: "opened" })) }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
const mockAccountLogin = jest.fn();
jest.mock("@/auth/SessionProvider", () => ({ useSession: () => ({ accountLogin: mockAccountLogin }) }));
jest.mock("@/features/accounts/AccountAuthForm", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    AccountAuthForm: ({ onAuthenticated }: { onAuthenticated: (dto: object) => void }) => (
      <Pressable accessibilityRole="button" onPress={() => onAuthenticated({})}>
        <Text>Valider la connexion</Text>
      </Pressable>
    ),
  };
});

const NAME = "Supprimer mon compte";
const PAGE = "https://www.ball-manager.fr/suppression-compte";

beforeEach(() => jest.clearAllMocks());

async function signInWith(result: { active: number; pending: number }) {
  mockAccountLogin.mockResolvedValue(result);
  await render(<AccountSignIn clubSlug="club-a" />);
  await fireEvent.press(screen.getByRole("button", { name: "Déjà un compte ? Se connecter" }));
  expect(screen.queryByRole("link", { name: NAME })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Valider la connexion" }));
}

describe("Supprimer mon compte sans session", () => {
  it.each([
    ["aucun licencié suivi", { active: 0, pending: 0 }],
    ["demande en attente", { active: 0, pending: 1 }],
  ])("après connexion, %s : le lien ouvre la page web de suppression", async (_label, result) => {
    await signInWith(result);
    await fireEvent.press(screen.getByRole("link", { name: NAME }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(PAGE);
  });

  it("licencié actif : pas de lien, la session s'ouvre", async () => {
    await signInWith({ active: 1, pending: 0 });
    expect(screen.queryByRole("link", { name: NAME })).toBeNull();
  });

  it("écran « Demande transmise au club » : même lien", async () => {
    await render(<LicensedAccountPending firstName="Léa" onBack={() => undefined} />);
    await fireEvent.press(screen.getByRole("link", { name: NAME }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(PAGE);
  });
});
