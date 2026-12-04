import { render, screen } from "@testing-library/react-native";
import AdminIntegrationsScreen from "@/app/(app)/c/[clubSlug]/admin/integrations";

const mockData = {
  integrations: { ffbb: { enabled: true, lastSyncAt: null, lastSyncStatus: "OK" }, fbi: { activeJob: null, configured: false, connected: false, username: null, lastLoginAt: null, lastError: null } },
  capabilities: { fbi: false },
};

jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mockData, isPending: false, isError: false, refetch: jest.fn(), dataUpdatedAt: 0 }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("@/auth/SessionProvider", () => ({ useActiveClub: () => ({ clubSlug: "club-demo", clubName: "Club Démo", timezone: "Europe/Paris" }) }));
jest.mock("@/features/admin/AdminScreen", () => ({ AdminScreen: ({ children }: { children: (session: unknown) => unknown }) => children({}) }));

describe("Intégrations : comportement", () => {
  it("affiche chaque intitulé avec sa valeur", async () => {
    await render(<AdminIntegrationsScreen />);
    expect(screen.getByText("Dernière synchro")).toBeTruthy();
    expect(screen.getByText("Jamais")).toBeTruthy();
    expect(screen.getByText("Résultat")).toBeTruthy();
    expect(screen.getByText("OK")).toBeTruthy();
  });
});
