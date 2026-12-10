import type { AccountSessionDto } from "@/api/endpoints/account";
import { createAccountRefresher } from "./account-refresh";

const dto = (refreshToken: string) => ({ accessToken: "a.b.c", refreshToken, expiresAt: "2099-01-01T00:00:00Z" }) as AccountSessionDto;

function deferred() {
  let resolve!: (value: AccountSessionDto) => void;
  const promise = new Promise<AccountSessionDto>((r) => (resolve = r));
  return { promise, resolve };
}

describe("rafraîchissement du jeton de compte", () => {
  it("deux demandes simultanées du même jeton : un seul appel", async () => {
    const answer = deferred();
    const refresh = jest.fn(() => answer.promise);
    const refresher = createAccountRefresher(refresh);
    const both = Promise.all([refresher.refresh("r1"), refresher.refresh("r1")]);
    answer.resolve(dto("r2"));
    await both;
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("latest attend le rafraîchissement en cours et rend le dernier jeton reçu", async () => {
    const answer = deferred();
    const refresher = createAccountRefresher(() => answer.promise);
    void refresher.refresh("r1");
    const latest = refresher.latest("r1");
    answer.resolve(dto("r2"));
    expect(await latest).toBe("r2");
  });

  it("latest garde le jeton connu si le rafraîchissement échoue", async () => {
    const refresher = createAccountRefresher(async () => {
      throw new Error("hors ligne");
    });
    void refresher.refresh("r1").catch(() => undefined);
    expect(await refresher.latest("r1")).toBe("r1");
  });

  it("jeton retiré (déconnexion) : plus aucun appel, y compris pour son successeur", async () => {
    const answer = deferred();
    const refresh = jest.fn(() => answer.promise);
    const refresher = createAccountRefresher(refresh);
    void refresher.refresh("r1");
    refresher.retire("r1");
    answer.resolve(dto("r2"));
    await refresher.latest("r1");
    await expect(refresher.refresh("r1")).rejects.toThrow();
    await expect(refresher.refresh("r2")).rejects.toThrow();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
