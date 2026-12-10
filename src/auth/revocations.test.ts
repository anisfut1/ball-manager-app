import { ApiError } from "@/api/errors";
import { memoryStorage } from "./secure-storage";
import { createRevocationQueue, MAX_REVOCATION_AGE_MS, REVOCATIONS_ENTRY, type RevocationDeps } from "./revocations";

// Données fictives uniquement.
const NOW = Date.parse("2026-12-10T12:00:00Z");
const ACCOUNT = { type: "account" as const, clubSlug: "club-a", secret: "refresh-fictif", createdAt: NOW };
const LINK = { type: "link" as const, clubSlug: "club-b", secret: "bmd_aaaaaaaaaaaaaaaaaaaaaaaa", createdAt: NOW };

const apiError = (status: number, code: string | null = null) => new ApiError("server", "x", status, code);
const fail = (error: unknown) => async () => {
  throw error;
};

function setup(overrides: Partial<RevocationDeps> = {}) {
  const storage = memoryStorage();
  const deps: RevocationDeps = {
    storage,
    signOut: jest.fn(async () => undefined),
    closeLinkSession: jest.fn(async () => undefined),
    latestRefreshToken: async (token) => token,
    now: () => NOW,
    log: jest.fn(),
    ...overrides,
  };
  const stored = () => JSON.parse(storage.dump()[REVOCATIONS_ENTRY] ?? "[]") as { secret: string }[];
  return { queue: createRevocationQueue(deps), deps, stored, storage };
}

describe("POST /v1/account/sign-out : chaque ligne du contrat", () => {
  it.each([
    ["204", async () => undefined, false],
    ["400 INVALID_REFRESH_TOKEN", fail(apiError(400, "INVALID_REFRESH_TOKEN")), false],
    ["400 BAD_REQUEST", fail(apiError(400, "BAD_REQUEST")), false],
    ["429 RATE_LIMITED", fail(apiError(429, "RATE_LIMITED")), true],
    ["503 SIGN_OUT_UNAVAILABLE", fail(apiError(503, "SIGN_OUT_UNAVAILABLE")), true],
    ["hors ligne", fail(new ApiError("offline", "x", 0)), true],
    ["délai dépassé", fail(new ApiError("timeout", "x", 0)), true],
    ["autre 5xx", fail(apiError(500)), true],
    ["404", fail(apiError(404)), true],
  ])("%s", async (_name, signOut, kept) => {
    const { queue, stored } = setup({ signOut });
    await queue.add(ACCOUNT);
    await queue.flush();
    expect(stored()).toHaveLength(kept ? 1 : 0);
  });

  it("BAD_REQUEST est journalisé, sans le jeton ; les autres réponses ne journalisent rien", async () => {
    const bad = setup({ signOut: fail(apiError(400, "BAD_REQUEST")) });
    await bad.queue.add(ACCOUNT);
    await bad.queue.flush();
    expect(bad.deps.log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(jest.mocked(bad.deps.log).mock.calls)).not.toContain(ACCOUNT.secret);

    const invalid = setup({ signOut: fail(apiError(400, "INVALID_REFRESH_TOKEN")) });
    await invalid.queue.add(ACCOUNT);
    await invalid.queue.flush();
    expect(invalid.deps.log).not.toHaveBeenCalled();
  });
});

describe("lien personnel : DELETE …/auth/session", () => {
  it.each([
    ["204", async () => undefined, false],
    ["401 (session inexistante)", fail(apiError(401, "SESSION_REQUIRED")), false],
    ["hors ligne", fail(new ApiError("offline", "x", 0)), true],
    ["503", fail(apiError(503)), true],
  ])("%s", async (_name, closeLinkSession, kept) => {
    const { queue, stored, deps } = setup({ closeLinkSession: jest.fn(closeLinkSession) });
    await queue.add(LINK);
    await queue.flush();
    expect(deps.closeLinkSession).toHaveBeenCalledWith("club-b", LINK.secret);
    expect(stored()).toHaveLength(kept ? 1 : 0);
  });
});

describe("conservation", () => {
  it("une entrée de plus de 30 jours est abandonnée sans appel", async () => {
    const { queue, stored, deps } = setup();
    await queue.add({ ...ACCOUNT, createdAt: NOW - MAX_REVOCATION_AGE_MS - 1 });
    await queue.flush();
    expect(deps.signOut).not.toHaveBeenCalled();
    expect(stored()).toHaveLength(0);
  });

  it("8 entrées au plus : les plus anciennes sont abandonnées, la valeur tient sous 2048 octets", async () => {
    const { queue, stored, storage } = setup();
    for (let i = 0; i < 10; i++) await queue.add({ ...LINK, clubSlug: `club-${i}`, secret: `bmd_${String(i).repeat(43)}`, createdAt: NOW + i });
    expect(stored().map((e) => e.secret.slice(4, 5))).toEqual(["2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(storage.dump()[REVOCATIONS_ENTRY]!.length).toBeLessThan(2048);
  });

  it("valeur illisible : file vide, sans erreur", async () => {
    const { queue, storage } = setup();
    await storage.set(REVOCATIONS_ENTRY, "pas du JSON");
    expect(await queue.list()).toEqual([]);
  });

  it("écriture impossible : l'entrée reste en mémoire et est tout de même envoyée", async () => {
    const storage = { ...memoryStorage(), set: fail(new Error("trousseau")) };
    const { queue, deps } = setup({ storage });
    await queue.add(ACCOUNT);
    await queue.flush();
    expect(deps.signOut).toHaveBeenCalledWith(ACCOUNT.secret);
  });
});

describe("rejeu", () => {
  it("le dernier jeton reçu est mémorisé avant l'envoi", async () => {
    const seen: string[] = [];
    const { queue, stored } = setup({
      latestRefreshToken: async () => "refresh-nouveau",
      signOut: async (token) => {
        seen.push(token, ...stored().map((e) => e.secret));
        throw new ApiError("offline", "x", 0);
      },
    });
    await queue.add(ACCOUNT);
    await queue.flush();
    expect(seen).toEqual(["refresh-nouveau", "refresh-nouveau"]);
    expect(stored()[0]!.secret).toBe("refresh-nouveau");
  });

  it("deux rejeux simultanés : un seul envoi par entrée", async () => {
    const { queue, deps } = setup();
    await queue.add(ACCOUNT);
    await Promise.all([queue.flush(), queue.flush()]);
    expect(deps.signOut).toHaveBeenCalledTimes(1);
  });

  it("une entrée ajoutée pendant un rejeu est traitée par le même rejeu", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { queue, deps, stored } = setup({ signOut: jest.fn(() => gate) });
    await queue.add(ACCOUNT);
    const first = queue.flush();
    await queue.add(LINK);
    const second = queue.flush();
    release();
    await Promise.all([first, second]);
    expect(deps.closeLinkSession).toHaveBeenCalledTimes(1);
    expect(stored()).toHaveLength(0);
  });
});
