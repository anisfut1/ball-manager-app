import type { DeleteAccountResult } from "@/api/endpoints/auth";
import { ApiError } from "@/api/errors";
import { deleteAccount } from "./auth-service";
import type { ClubSession, SessionState } from "./session-model";

// Données fictives uniquement.
const club = (clubSlug: string): ClubSession => ({ clubSlug, clubName: clubSlug.toUpperCase(), accentColor: null, timezone: "Europe/Paris", secret: `bmd_sentinelle_${clubSlug}`, people: [], activeLicencieId: null });
const state: SessionState = { v: 1, active: "club-a", clubs: { "club-a": club("club-a"), "club-b": club("club-b") } };
const failed: DeleteAccountResult = { kind: "failed", error: new ApiError("server", "x", 500) };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("deleteAccount (service)", () => {
  it("séquentiel : le club suivant n'est appelé qu'après la réponse du précédent, avec son propre secret", async () => {
    const first = deferred<DeleteAccountResult>();
    const calls: string[] = [];
    const api = {
      deleteAccount: jest.fn((slug: string, secret: string) => {
        calls.push(`${slug}:${secret}`);
        return slug === "club-a" ? first.promise : Promise.resolve<DeleteAccountResult>({ kind: "deleted" });
      }),
    };
    const done = deleteAccount(api, state, async () => undefined);
    await tick();
    expect(calls).toEqual(["club-a:bmd_sentinelle_club-a"]);
    first.resolve({ kind: "deleted" });
    await done;
    expect(calls).toEqual(["club-a:bmd_sentinelle_club-a", "club-b:bmd_sentinelle_club-b"]);
  });

  it("un échec laisse CE club intact, nettoie les autres et le dit", async () => {
    const removed: string[] = [];
    const api = { deleteAccount: async (slug: string) => (slug === "club-a" ? failed : ({ kind: "deleted" } as const)) };
    const outcome = await deleteAccount(api, state, async (_next, slug) => void removed.push(slug));
    expect(removed).toEqual(["club-b"]);
    expect(Object.keys(outcome.state.clubs)).toEqual(["club-a"]);
    expect(outcome.failed).toEqual([{ clubSlug: "club-a", clubName: "CLUB-A", expired: false }]);
  });
});

const account = (clubSlug: string, email: string | null): ClubSession => ({ ...club(clubSlug), secret: `entete.${clubSlug}.signature`, account: { refreshToken: `refresh-${clubSlug}`, expiresAt: "2099-01-01T00:00:00.000Z", email } });
const accounts = (a: string | null, b: string | null): SessionState => ({ v: 1, active: "club-a", clubs: { "club-a": account("club-a", a), "club-b": account("club-b", b) } });
const DELETED: DeleteAccountResult = { kind: "deleted" };
const EXPIRED: DeleteAccountResult = { kind: "session_invalid" };

async function run(start: SessionState, replies: Record<string, DeleteAccountResult>) {
  const cleared: string[] = [];
  const outcome = await deleteAccount({ deleteAccount: async (slug) => replies[slug]! }, start, async (_next, slug) => void cleared.push(slug));
  return { cleared: cleared.sort(), kept: Object.keys(outcome.state.clubs), failed: outcome.failed.map((f) => f.clubSlug), outcome };
}

describe("deleteAccount (service) — compte suivi dans plusieurs clubs", () => {
  it.each([
    ["204 puis 401", DELETED, EXPIRED],
    ["401 puis 204", EXPIRED, DELETED],
    ["204 puis erreur serveur", DELETED, failed],
    ["erreur serveur puis 204", failed, DELETED],
  ])("même e-mail, %s : les deux clubs sont retirés et nettoyés, aucun échec", async (_label, first, second) => {
    const result = await run(accounts("parent@exemple.test", " Parent@Exemple.test "), { "club-a": first, "club-b": second });
    expect(result).toMatchObject({ cleared: ["club-a", "club-b"], kept: [], failed: [] });
  });

  it("401 sans aucun 204 : échec signalé comme connexion expirée, clubs conservés", async () => {
    const result = await run(accounts("parent@exemple.test", "parent@exemple.test"), { "club-a": EXPIRED, "club-b": EXPIRED });
    expect(result).toMatchObject({ cleared: [], kept: ["club-a", "club-b"], failed: ["club-a", "club-b"] });
    expect(result.outcome.failed.map((f) => f.expired)).toEqual([true, true]);
  });

  it.each([
    ["deux comptes différents", "parent@exemple.test", "autre@exemple.test"],
    ["e-mail inconnu", null, null],
  ])("%s : le 204 de l'un ne vaut pas suppression de l'autre", async (_label, a, b) => {
    const result = await run(accounts(a, b), { "club-a": DELETED, "club-b": EXPIRED });
    expect(result).toMatchObject({ cleared: ["club-a"], kept: ["club-b"], failed: ["club-b"] });
  });

  it("lien personnel inchangé : un 401 retire le club, sans échec", async () => {
    const result = await run(state, { "club-a": EXPIRED, "club-b": EXPIRED });
    expect(result).toMatchObject({ cleared: ["club-a", "club-b"], kept: [], failed: [] });
  });
});

const ADMIN_REFUSED: DeleteAccountResult = { kind: "failed", error: new ApiError("forbidden", "x", 403, "ADMIN_ACCOUNT") };
const FORBIDDEN_OTHER: DeleteAccountResult = { kind: "failed", error: new ApiError("forbidden", "x", 403, "AUTRE_CODE") };

describe("deleteAccount (service) — refus ADMIN_ACCOUNT", () => {
  async function runOrdered(start: SessionState, replies: Record<string, DeleteAccountResult>) {
    const calls: string[] = [];
    const cleared: string[] = [];
    const outcome = await deleteAccount(
      { deleteAccount: async (slug) => (calls.push(slug), replies[slug]!) },
      start,
      async (_next, slug) => void cleared.push(slug),
    );
    return { calls, cleared, kept: Object.keys(outcome.state.clubs), outcome };
  }

  it("un club, refus ADMIN_ACCOUNT : adminRefused, aucun échec générique, club conservé", async () => {
    const one: SessionState = { v: 1, active: "club-a", clubs: { "club-a": account("club-a", "admin@exemple.test") } };
    const result = await runOrdered(one, { "club-a": ADMIN_REFUSED });
    expect(result.outcome).toMatchObject({ adminRefused: true, failed: [] });
    expect(result).toMatchObject({ cleared: [], kept: ["club-a"] });
  });

  it("deux clubs : la boucle s'arrête au premier refus, aucun second appel, rien retiré", async () => {
    const result = await runOrdered(accounts("admin@exemple.test", "admin@exemple.test"), { "club-a": ADMIN_REFUSED, "club-b": DELETED });
    expect(result).toMatchObject({ calls: ["club-a"], cleared: [], kept: ["club-a", "club-b"] });
    expect(result.outcome.adminRefused).toBe(true);
  });

  it("comptes traités avant les liens personnels : un lien + un compte admin → refus, AUCUN club retiré", async () => {
    const mixed: SessionState = { v: 1, active: "club-a", clubs: { "club-a": club("club-a"), "club-b": account("club-b", "admin@exemple.test") } };
    const result = await runOrdered(mixed, { "club-a": DELETED, "club-b": ADMIN_REFUSED });
    expect(result).toMatchObject({ calls: ["club-b"], cleared: [], kept: ["club-a", "club-b"] });
    expect(result.outcome.adminRefused).toBe(true);
  });

  it("sentinelles : un 403 avec un autre code reste un échec générique ; sans refus, adminRefused est faux", async () => {
    const other = await runOrdered(accounts("a@exemple.test", "a@exemple.test"), { "club-a": FORBIDDEN_OTHER, "club-b": DELETED });
    expect(other.outcome).toMatchObject({ adminRefused: false });
    const ok = await runOrdered(accounts("a@exemple.test", "a@exemple.test"), { "club-a": DELETED, "club-b": EXPIRED });
    expect(ok.outcome).toMatchObject({ adminRefused: false, failed: [] });
  });
});
