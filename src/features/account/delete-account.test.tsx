import { Text } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import createClient from "openapi-fetch";
import type { paths } from "@/api/generated/schema";
import { setApiClientForTests } from "@/api/client";
import { SessionProvider, useSession } from "@/auth/SessionProvider";
import { SESSION_KEY } from "@/auth/session-repository";
import { serializeState, type ClubSession, type SessionState } from "@/auth/session-model";
import { clearAccountDeletedNotice } from "@/auth/account-deleted-notice";
import { peekPendingDestination, setPendingDestination } from "@/linking/pendingDestination";
import { AccountDeletedBanner } from "./AccountDeletedBanner";
import { DeleteAccountSection } from "./DeleteAccountSection";

// Aucun appel réseau réel : `fetch` est simulé, la vraie route de suppression n'est JAMAIS appelée.
jest.mock("expo-notifications", () => ({}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: "opened" })), openAuthSessionAsync: jest.fn() }));
jest.mock("@/auth/secure-storage", () => {
  const actual = jest.requireActual("@/auth/secure-storage");
  return { ...actual, secureStorage: actual.memoryStorage() };
});

const storage = (jest.requireMock("@/auth/secure-storage") as { secureStorage: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void>; dump(): Record<string, string> } }).secureStorage;

const SENTINEL_A = "bmd_sentinelle_a_0123456789abcdef";
const SENTINEL_B = "bmd_sentinelle_b_0123456789abcdef";
const LEA = { licencieId: "lic-lea", firstName: "Léa", lastName: "Exemple", teamId: null };
const TOM = { licencieId: "lic-tom", firstName: "Tom", lastName: "Exemple", teamId: null };

function club(clubSlug: string, clubName: string, secret: string, people: ClubSession["people"]): ClubSession {
  return { clubSlug, clubName, accentColor: null, timezone: "Europe/Paris", secret, people, activeLicencieId: people[0]!.licencieId };
}
const CLUB_A = club("club-a", "Club A", SENTINEL_A, [LEA]);
const CLUB_B = club("club-b", "Club B", SENTINEL_B, [TOM]);
const stateOf = (...clubs: ClubSession[]): SessionState => ({ v: 1, active: clubs[0]!.clubSlug, clubs: Object.fromEntries(clubs.map((c) => [c.clubSlug, c])) });

// Sessions par compte (e-mail + mot de passe) : jeton d'accès au format JWT, jeton de rafraîchissement.
function accountClub(clubSlug: string, clubName: string, letter: string, email: string, people: ClubSession["people"]): ClubSession {
  return { ...club(clubSlug, clubName, `entete.sentinelle_jwt_${letter}.signature`, people), account: { refreshToken: `sentinelle_refresh_${letter}`, expiresAt: "2099-01-01T00:00:00.000Z", email } };
}
const ACCOUNT_A = accountClub("club-a", "Club A", "a", "parent@exemple.test", [LEA]);

type Reply = "204" | "401" | "403" | "500" | "network";
let deleteReplies: Record<string, Reply[]>;
let log: string[];
let statuses: string[];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function installNetwork(state: SessionState) {
  const fetchMock = async (request: Request) => {
    const { pathname } = new URL(request.url);
    log.push(`${request.method} ${pathname}`);
    const slug = /\/clubs\/([^/]+)/.exec(pathname)?.[1] ?? "";
    if (request.method === "DELETE" && (pathname.endsWith("/auth/me") || pathname.endsWith("/account"))) {
      const reply = deleteReplies[slug]?.shift() ?? "204";
      if (reply === "network") throw new TypeError("Network request failed");
      if (reply === "204") return new Response(null, { status: 204 });
      if (reply === "403") return json(403, { error: { code: "ADMIN_ACCOUNT", message: "message du back" } });
      const unauthorized = pathname.endsWith("/account") ? "SESSION_EXPIRED" : "SESSION_INVALID";
      return json(Number(reply), { error: { code: reply === "401" ? unauthorized : "INTERNAL", message: "x" } });
    }
    if (request.method === "GET" && pathname.endsWith("/auth/session")) return json(200, { people: state.clubs[slug]?.people ?? [] });
    if (request.method === "GET" && pathname.endsWith("/account")) {
      const session = state.clubs[slug];
      return json(200, { id: "compte", email: session?.account?.email ?? null, people: (session?.people ?? []).map((p) => ({ ...p, status: "active" })) });
    }
    return json(404, { error: { code: "NOT_FOUND", message: "x" } });
  };
  setApiClientForTests(createClient<paths>({ baseUrl: "https://api.test", fetch: fetchMock as unknown as typeof fetch }));
}

function Probe() {
  const { status } = useSession();
  statuses.push(status);
  return <Text testID="status">{status}</Text>;
}

async function mount(state: SessionState) {
  await storage.set(SESSION_KEY, serializeState(state));
  installNetwork(state);
  const queryClient = new QueryClient();
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Probe />
          <AccountDeletedBanner />
          <DeleteAccountSection />
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  // Démarrage terminé (restauration + revalidation en arrière-plan) avant d'observer quoi que ce soit.
  await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("AUTHENTICATED"));
  log.length = 0;
  statuses.length = 0;
}

const deleteCalls = () => log.filter((l) => l.startsWith("DELETE"));
const stored = () => Object.values(storage.dump()).join("\n");

async function openConfirmation() {
  await fireEvent.press(screen.getByRole("button", { name: "Supprimer mon compte" }));
}
async function confirm() {
  await fireEvent.press(screen.getByRole("button", { name: "Supprimer définitivement" }));
}

beforeEach(async () => {
  deleteReplies = {};
  log = [];
  statuses = [];
  clearAccountDeletedNotice();
  setPendingDestination(null);
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
  for (const key of Object.keys(storage.dump())) await storage.remove(key);
});
afterEach(() => setApiClientForTests(null));

describe("Supprimer mon compte — confirmation", () => {
  it("sans confirmation : ouvre la confirmation (clubs, prénoms, supprimé / conservé) et n'appelle rien", async () => {
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    expect(screen.getByText("Club A")).toBeTruthy();
    expect(screen.getByText("Léa")).toBeTruthy();
    expect(screen.getByText("Club B")).toBeTruthy();
    expect(screen.getByText("Tom")).toBeTruthy();
    expect(screen.getByText(/Supprimé/)).toBeTruthy();
    expect(screen.getByText(/Conservé/)).toBeTruthy();
    expect(screen.getByText(/autre parent/i)).toBeTruthy();
    expect(log).toEqual([]);
    expect(stored()).toContain(SENTINEL_A);
  });

  it("annulation : aucun appel, la session est toujours là", async () => {
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    await fireEvent.press(screen.getByRole("button", { name: "Annuler" }));
    expect(log).toEqual([]);
    expect(stored()).toContain(SENTINEL_A);
    expect(stored()).toContain(SENTINEL_B);
  });
});

describe("Supprimer mon compte — exécution (un club par un, dans l'ordre)", () => {
  it("deux clubs en 204 : 2 appels dans l'ordre, plus aucune sentinelle, retour à l'accueil avec le message", async () => {
    setPendingDestination({ clubSlug: "club-a", route: "/c/club-a/planning" });
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(deleteCalls()).toEqual(["DELETE /v1/public/clubs/club-a/auth/me", "DELETE /v1/public/clubs/club-b/auth/me"]);
    expect(stored()).not.toContain("bmd_sentinelle");
    expect(screen.getByText("Ton compte a été supprimé.")).toBeTruthy();
    expect(peekPendingDestination()).toBeNull();
  });

  it("après un 204 : aucun autre appel réseau (ni DELETE /auth/session, ni push)", async () => {
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(log).toHaveLength(2);
    expect(log.every((l) => l.endsWith("/auth/me"))).toBe(true);
  });

  it("club-a en 204, club-b en 500 : A disparaît, B reste, l'app reste connectée, le message nomme B, le nouvel essai ne vise que B", async () => {
    deleteReplies = { "club-b": ["500", "204"] };
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(/n'a pas pu être supprimé/)).toBeTruthy());
    expect(screen.getByText(/pour : Club B\./)).toBeTruthy();
    expect(screen.queryByText("Club A")).toBeNull();
    expect(stored()).not.toContain(SENTINEL_A);
    expect(stored()).toContain(SENTINEL_B);
    expect(screen.getByTestId("status").props.children).toBe("AUTHENTICATED");
    expect(screen.getByText(/n'a pas pu être supprimé/)).toBeTruthy();
    expect(screen.queryByText("Ton compte a été supprimé.")).toBeNull();

    log.length = 0;
    await confirm();
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(deleteCalls()).toEqual(["DELETE /v1/public/clubs/club-b/auth/me"]);
    expect(stored()).not.toContain("bmd_sentinelle");
  });

  it("erreur réseau : la session reste, un message s'affiche, le bouton est de nouveau actif", async () => {
    deleteReplies = { "club-a": ["network"] };
    await mount(stateOf(CLUB_A));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(/n'a pas pu être supprimé/)).toBeTruthy());
    expect(stored()).toContain(SENTINEL_A);
    expect(screen.getByRole("button", { name: "Supprimer définitivement" }).props.accessibilityState.disabled).toBe(false);
  });

  it("500 sur l'unique club : même chose, session conservée", async () => {
    deleteReplies = { "club-a": ["500"] };
    await mount(stateOf(CLUB_A));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(/n'a pas pu être supprimé/)).toBeTruthy());
    expect(stored()).toContain(SENTINEL_A);
    expect(screen.getByTestId("status").props.children).toBe("AUTHENTICATED");
  });

  it("club-a en 401 : même nettoyage qu'un 204, sans passer par EXPIRED ni double navigation", async () => {
    deleteReplies = { "club-a": ["401"] };
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(stored()).not.toContain("bmd_sentinelle");
    expect(statuses).not.toContain("EXPIRED");
    expect(screen.getByText("Ton compte a été supprimé.")).toBeTruthy();
    expect(deleteCalls()).toHaveLength(2);
  });

  it("double appui : la séquence ne part qu'une fois", async () => {
    await mount(stateOf(CLUB_A, CLUB_B));
    await openConfirmation();
    const button = screen.getByRole("button", { name: "Supprimer définitivement" });
    // Deux appuis dans le même tick, avant tout rendu : seul le garde de la séquence peut l'empêcher.
    await act(async () => {
      button.props.onClick();
      button.props.onClick();
    });
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(deleteCalls()).toHaveLength(2);
  });
});

const removed = () => within(screen.getByTestId("delete-account-removed"));
const kept = () => within(screen.getByTestId("delete-account-kept"));
const DETAIL = "Voir le détail sur le site";

async function expectDetailLink() {
  await fireEvent.press(screen.getByRole("link", { name: DETAIL }));
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://www.ball-manager.fr/suppression-compte");
}

describe("Supprimer mon compte — texte selon le mode de connexion", () => {
  it("compte : ne promet pas d'effacer le téléphone ni la photo, dit ce qui reste, renvoie vers le site", async () => {
    await mount(stateOf(ACCOUNT_A));
    await openConfirmation();
    expect(screen.queryByText("• Ton e-mail, ton téléphone et ta photo")).toBeNull();
    expect(screen.getByText("Cette action est définitive. Ton compte sera supprimé sur cet iPhone et sur tous tes autres appareils.")).toBeTruthy();
    expect(removed().queryByText(/téléphone/i)).toBeNull();
    expect(removed().queryByText(/photo/i)).toBeNull();
    for (const line of ["Ton compte, avec ton e-mail de connexion et ton mot de passe", "Tes rattachements aux licenciés, dans tous tes clubs", "Les rôles de ton compte dans les clubs", "Les jetons de notification de ton compte"]) {
      expect(removed().getByText(`• ${line}`)).toBeTruthy();
    }
    expect(kept().getByText("• La fiche licencié, gérée par le club, avec l'e-mail, le téléphone et la photo qu'elle contient")).toBeTruthy();
    expect(kept().getByText("• Les liens personnels envoyés par le club")).toBeTruthy();
    expect(kept().getByText("Pour faire effacer cet e-mail, ce téléphone et cette photo, écris-nous : voir le détail sur le site.")).toBeTruthy();
    expect(screen.queryByText(/autre parent/i)).toBeNull();
    await expectDetailLink();
  });

  it("lien personnel : le texte validé, l'avertissement « autre parent » et le lien vers le site", async () => {
    await mount(stateOf(CLUB_A));
    await openConfirmation();
    expect(screen.getByText("Cette action est définitive. Ton accès sera supprimé sur cet iPhone et sur tous tes autres appareils.")).toBeTruthy();
    for (const line of ["Ton accès par lien personnel, sur cet iPhone et sur tous tes autres appareils (et sur le web)", "Ton e-mail, ton téléphone et ta photo", "Tes rôles dans le club (coach, administrateur, coordinateur des dérogations)"]) {
      expect(removed().getByText(`• ${line}`)).toBeTruthy();
    }
    for (const line of ["La fiche sportive gérée par le club", "Ton nom et ton numéro de licence, pour les feuilles de match et les historiques", "Un compte e-mail et mot de passe, s'il en existe un : il garde son accès"]) {
      expect(kept().getByText(`• ${line}`)).toBeTruthy();
    }
    expect(screen.getByText("Si un autre parent a accès à ces enfants avec le même lien, son accès sera aussi coupé.")).toBeTruthy();
    await expectDetailLink();
  });

  it("les deux modes sur le même téléphone : deux blocs titrés par leurs clubs", async () => {
    await mount(stateOf(ACCOUNT_A, CLUB_B));
    await openConfirmation();
    expect(screen.getByRole("header", { name: "Avec ton compte : Club A" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Avec un lien personnel : Club B" })).toBeTruthy();
    expect(screen.getByText("• Ton compte, avec ton e-mail de connexion et ton mot de passe")).toBeTruthy();
    expect(screen.getByText("• Ton e-mail, ton téléphone et ta photo")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: DETAIL })).toHaveLength(1);
  });
});

describe("Supprimer mon compte — un compte, plusieurs clubs", () => {
  const A = accountClub("club-a", "Club A", "a", "Rida@x.fr", [LEA]);
  const B = accountClub("club-b", "Club B", "b", "rida@x.fr", [TOM]);
  const EXPIRED_MESSAGE = "Ta connexion a expiré : le compte n'a pas été supprimé pour Club A, Club B. Reconnecte-toi, ou supprime-le depuis le site.";

  it("204 puis 401, e-mails à la casse différente : succès, et plus aucun jeton sur le téléphone", async () => {
    deleteReplies = { "club-a": ["204"], "club-b": ["401"] };
    await mount(stateOf(A, B));
    expect(stored()).toContain("sentinelle_jwt_b");
    expect(stored()).toContain("sentinelle_refresh_b");
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("UNAUTHENTICATED"));
    expect(screen.getByText("Ton compte a été supprimé.")).toBeTruthy();
    expect(screen.queryByText(/n'a pas (pu )?été supprimé/)).toBeNull();
    expect(stored()).not.toContain("sentinelle_jwt");
    expect(stored()).not.toContain("sentinelle_refresh");
    expect(deleteCalls()).toEqual(["DELETE /v1/public/clubs/club-a/account", "DELETE /v1/public/clubs/club-b/account"]);
  });

  it("401 sans aucun 204 : échec, clubs et jetons conservés, message dédié, pas d'annonce de suppression", async () => {
    deleteReplies = { "club-a": ["401"], "club-b": ["401"] };
    await mount(stateOf(A, B));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(EXPIRED_MESSAGE)).toBeTruthy());
    expect(screen.queryByText("Ton compte a été supprimé.")).toBeNull();
    expect(screen.queryByText(/Vérifie ta connexion/)).toBeNull();
    expect(stored()).toContain("sentinelle_jwt_a");
    expect(stored()).toContain("sentinelle_refresh_b");
  });
});

describe("Supprimer mon compte — refus ADMIN_ACCOUNT", () => {
  const ADMIN_MESSAGE = "Tu es administrateur d'un club : demande à un autre administrateur de te retirer ce rôle, ou écris à contact@ball-manager.fr.";
  const A = accountClub("club-a", "Club A", "a", "admin@exemple.test", [LEA]);
  const B = accountClub("club-b", "Club B", "b", "admin@exemple.test", [TOM]);

  async function refuse(state: SessionState) {
    await mount(state);
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(ADMIN_MESSAGE)).toBeTruthy());
  }

  it("un club : message validé, ni « Vérifie ta connexion » ni « Réessayer », club et session conservés", async () => {
    deleteReplies = { "club-a": ["403"] };
    await refuse(stateOf(A));
    expect(screen.queryByText(/Vérifie ta connexion/)).toBeNull();
    expect(screen.queryByText(/Réessayer/i)).toBeNull();
    expect(screen.queryByText("Ton compte a été supprimé.")).toBeNull();
    expect(screen.getByTestId("status").props.children).toBe("AUTHENTICATED");
    expect(stored()).toContain("sentinelle_jwt_a");
    expect(stored()).toContain("sentinelle_refresh_a");
  });

  it("deux clubs : message une seule fois, un seul appel, aucun club retiré", async () => {
    deleteReplies = { "club-a": ["403"] };
    await refuse(stateOf(A, B));
    expect(screen.getAllByText(ADMIN_MESSAGE)).toHaveLength(1);
    expect(deleteCalls()).toEqual(["DELETE /v1/public/clubs/club-a/account"]);
    expect(stored()).toContain("sentinelle_jwt_a");
    expect(stored()).toContain("sentinelle_jwt_b");
  });

  it("un lien personnel + un compte admin : le compte est traité d'abord, refus, aucun club supprimé", async () => {
    deleteReplies = { "club-b": ["403"] };
    await refuse(stateOf(CLUB_A, accountClub("club-b", "Club B", "b", "admin@exemple.test", [TOM])));
    expect(deleteCalls()).toEqual(["DELETE /v1/public/clubs/club-b/account"]);
    expect(stored()).toContain(SENTINEL_A);
    expect(stored()).toContain("sentinelle_jwt_b");
  });

  it("sentinelle réseau : « Vérifie ta connexion » inchangé", async () => {
    deleteReplies = { "club-a": ["network"] };
    await mount(stateOf(A));
    await openConfirmation();
    await confirm();
    await waitFor(() => expect(screen.getByText(/Vérifie ta connexion/)).toBeTruthy());
    expect(screen.queryByText(ADMIN_MESSAGE)).toBeNull();
  });
});
