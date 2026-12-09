import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { ApiError } from "@/api/errors";
import { accountApi } from "@/api/endpoints/account";
import type { ClubSession } from "@/auth/session-model";
import { AccountSection } from "./AccountSection";

// Données fictives uniquement : aucun appel réseau, l'API est simulée.
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("@/auth/SessionProvider", () => ({ useSession: () => ({ accountToken: async () => "test-token", refresh: async () => undefined }) }));
jest.mock("@/api/endpoints/account", () => ({ accountApi: { invite: jest.fn() } }));

const CLUB: ClubSession = {
  clubSlug: "club-a",
  clubName: "Club A",
  accentColor: null,
  timezone: "Europe/Paris",
  secret: "entete.test.signature",
  people: [{ licencieId: "lic-lea", firstName: "Léa", lastName: "Exemple", teamId: null }],
  activeLicencieId: "lic-lea",
  account: { refreshToken: "refresh-test", expiresAt: "2099-01-01T00:00:00.000Z", email: "fake@example.test" },
};
const VALIDATION_MESSAGE = "Ce rattachement doit d'abord être validé par le club pour inviter un proche.";

let alert: jest.SpyInstance;
beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

async function pressInvite() {
  await render(<AccountSection club={CLUB} />);
  await fireEvent.press(screen.getByText("Léa Exemple"));
  const invite = (alert.mock.calls[0]![2] as AlertButton[]).find((b) => b.text === "Inviter un proche")!;
  await act(async () => {
    await invite.onPress!();
  });
}

describe("AccountSection — invitation refusée", () => {
  it("403 LINK_REQUIRES_CLUB_VALIDATION : message validé à la place du message du back", async () => {
    jest.mocked(accountApi.invite).mockRejectedValue(new ApiError("forbidden", "message du back", 403, "LINK_REQUIRES_CLUB_VALIDATION"));
    await pressInvite();
    await waitFor(() => expect(screen.getByText(VALIDATION_MESSAGE)).toBeTruthy());
    expect(screen.queryByText("message du back")).toBeNull();
  });

  it("sentinelle : un autre refus garde le message du back", async () => {
    jest.mocked(accountApi.invite).mockRejectedValue(new ApiError("forbidden", "message du back", 403, "NOT_LINKED"));
    await pressInvite();
    await waitFor(() => expect(screen.getByText("message du back")).toBeTruthy());
    expect(screen.queryByText(VALIDATION_MESSAGE)).toBeNull();
  });
});
