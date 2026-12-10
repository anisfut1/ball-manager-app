import { ApiError } from "@/api/errors";
import { memoryStorage } from "@/auth/secure-storage";
import { ACCOUNT_ADMIN_TTL_MS, accountAdminSession, forgetAccountAdmin, needsRefresh, readAdminSession, tokenSubject, validAdminSession, writeAdminSession, type AdminSession } from "./admin-session";

const NOW = Date.parse("2026-10-22T10:00:00Z");
const session = (expiresAt: string, accessToken = "jwt-1"): AdminSession => ({ accessToken, refreshToken: "refresh-1", expiresAt, clubId: "club-a-id", email: "admin@example.test" });

describe("session d'administration (compte club_admin)", () => {
  it("gardée par club ; données illisibles = pas de session", async () => {
    const storage = memoryStorage({ "bm.admin.club-b": "{pas du json" });
    await writeAdminSession(storage, "club-a", session("2026-10-22T11:00:00Z"));
    expect(await readAdminSession(storage, "club-a")).toMatchObject({ clubId: "club-a-id" });
    expect(await readAdminSession(storage, "club-b")).toBeNull();
  });

  it("rafraîchie seulement à moins de 2 min de l'expiration", async () => {
    expect(needsRefresh(session("2026-10-22T10:30:00Z"), NOW)).toBe(false);
    expect(needsRefresh(session("2026-10-22T10:01:00Z"), NOW)).toBe(true);
    const storage = memoryStorage();
    await writeAdminSession(storage, "club-a", session("2026-10-22T10:01:00Z"));
    const refresh = jest.fn(async () => session("2026-10-22T11:01:00Z", "jwt-2"));
    expect((await validAdminSession(storage, "club-a", refresh, NOW))?.accessToken).toBe("jwt-2");
    expect((await readAdminSession(storage, "club-a"))?.accessToken).toBe("jwt-2");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("rafraîchissement refusé (rôle retiré, session expirée) : session effacée ; coupure réseau : gardée", async () => {
    const storage = memoryStorage();
    await writeAdminSession(storage, "club-a", session("2026-10-22T09:00:00Z"));
    await expect(validAdminSession(storage, "club-a", async () => Promise.reject(new ApiError("offline", "Pas de connexion", 0)), NOW)).rejects.toThrow("Pas de connexion");
    expect(await readAdminSession(storage, "club-a")).not.toBeNull();
    expect(await validAdminSession(storage, "club-a", async () => Promise.reject(new ApiError("forbidden", "Ce compte n'est pas administrateur de ce club.", 403)), NOW)).toBeNull();
    expect(await readAdminSession(storage, "club-a")).toBeNull();
  });
});

describe("accès direct par le compte connecté de l'app (2026-12-10)", () => {
  const jwt = (sub: string) => `x.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.y`;
  beforeEach(() => forgetAccountAdmin());

  it("compte admin : session sans formulaire, réponse du serveur gardée 5 min par compte", async () => {
    const lookup = jest.fn(async () => ({ clubId: "club-a-id", email: "admin@example.test" }));
    const deps = { accountToken: async () => jwt("user-admin"), lookup };
    expect(await accountAdminSession("club-a", deps, NOW)).toMatchObject({ accessToken: jwt("user-admin"), clubId: "club-a-id", viaAccount: true });
    await accountAdminSession("club-a", deps, NOW + 60_000);
    expect(lookup).toHaveBeenCalledTimes(1);
    await accountAdminSession("club-a", deps, NOW + ACCOUNT_ADMIN_TTL_MS + 1);
    expect(lookup).toHaveBeenCalledTimes(2);
    // Autre compte connecté : jamais la réponse du précédent.
    await accountAdminSession("club-a", { accountToken: async () => jwt("user-autre"), lookup }, NOW + ACCOUNT_ADMIN_TTL_MS + 2);
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it("pas de compte, compte non admin (403) ou serveur sans la route (404) : formulaire", async () => {
    const lookup = jest.fn(async () => ({ clubId: "club-a-id", email: null }));
    expect(await accountAdminSession("club-a", { accountToken: async () => null, lookup }, NOW)).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
    for (const status of [403, 404]) {
      forgetAccountAdmin();
      const refuse = async (): Promise<{ clubId: string; email: string | null }> => {
        throw new ApiError("forbidden", "refusé", status);
      };
      expect(await accountAdminSession("club-a", { accountToken: async () => jwt("user-coach"), lookup: refuse }, NOW)).toBeNull();
    }
  });

  it("coupure réseau : l'erreur remonte (pas de formulaire à tort)", async () => {
    const fail = async (): Promise<{ clubId: string; email: string | null }> => {
      throw new Error("network");
    };
    await expect(accountAdminSession("club-a", { accountToken: async () => jwt("user-admin"), lookup: fail }, NOW)).rejects.toThrow("network");
  });

  it("lit le compte du jeton", () => {
    expect(tokenSubject(jwt("user-admin"))).toBe("user-admin");
    expect(tokenSubject("pas-un-jwt")).toBeNull();
  });
});
