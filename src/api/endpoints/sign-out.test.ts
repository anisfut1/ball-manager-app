import { setApiClientForTests } from "@/api/client";
import { accountApi } from "./account";

jest.mock("@/config/env", () => ({ ...jest.requireActual("@/config/env"), requireApiUrl: () => "https://api.test" }));

/** POST /v1/account/sign-out : jeton de rafraîchissement seul, sans en-tête, délai de 45 s. */
describe("fermeture de la session d'un compte", () => {
  const originalFetch = global.fetch;
  let request: Request;

  beforeEach(() => setApiClientForTests(null));
  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
  });

  it("envoie le refreshToken seul, sans en-tête Authorization", async () => {
    global.fetch = jest.fn(async (input: Request) => {
      request = input.clone();
      return new Response(null, { status: 204 });
    }) as unknown as typeof fetch;
    await accountApi.signOut("refresh-fictif");
    expect(request.method).toBe("POST");
    expect(request.url).toBe("https://api.test/v1/account/sign-out");
    expect(request.headers.get("Authorization")).toBeNull();
    expect(await request.json()).toEqual({ refreshToken: "refresh-fictif" });
  });

  it("attend 45 s avant d'abandonner", async () => {
    jest.useFakeTimers();
    let signal: AbortSignal | undefined;
    global.fetch = jest.fn(
      (input: Request) =>
        new Promise<Response>((_resolve, reject) => {
          signal = input.signal;
          input.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        }),
    ) as unknown as typeof fetch;
    const outcome = accountApi.signOut("refresh-fictif").catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(44_999);
    expect(signal?.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(await outcome).toMatchObject({ kind: "timeout" });
  });
});
