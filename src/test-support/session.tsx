import { useEffect } from "react";
import { AppState } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import createClient from "openapi-fetch";
import type { paths } from "@/api/generated/schema";
import { setApiClientForTests } from "@/api/client";
import { SessionProvider, useSession } from "@/auth/SessionProvider";
import { secureStorage } from "@/auth/secure-storage";
import { parseState, type ClubSession, type SessionState } from "@/auth/session-model";
import { SESSION_KEY } from "@/auth/session-repository";
import { PushBridge } from "@/push/PushBridge";

/** Harnais : SessionProvider + PushBridge sur un réseau simulé. Données fictives uniquement. */
export interface NetworkCall {
  method: string;
  path: string;
  authorization: string | null;
  body: Record<string, unknown> | undefined;
}

/** `"offline"` : requête qui échoue ; `undefined` : réponse par défaut. */
export type Reply = { status: number; code?: string; body?: unknown } | "offline" | undefined;

const person = (id: string) => ({ licencieId: id, firstName: id, lastName: "Exemple", teamId: null });

export const linkClub = (slug: string, secret = `bmd_${slug.replace(/-/g, "_")}_aaaaaaaaaaaaaaaaaaaa`): ClubSession => ({
  clubSlug: slug,
  clubName: slug,
  accentColor: null,
  timezone: "Europe/Paris",
  secret,
  people: [person(`lic-${slug}`)],
  activeLicencieId: `lic-${slug}`,
});

export const accountClub = (slug: string, refreshToken = `refresh-${slug}`, expiresAt = "2099-01-01T00:00:00Z"): ClubSession => ({
  ...linkClub(slug),
  secret: `jwt.${slug}.sig`,
  account: { refreshToken, expiresAt, email: "parent@example.com" },
});

export const stateOf = (...clubs: ClubSession[]): SessionState => ({ v: 1, active: clubs[0]?.clubSlug ?? null, clubs: Object.fromEntries(clubs.map((c) => [c.clubSlug, c])) });

export function installNetwork(handler: (call: NetworkCall) => Reply | Promise<Reply> = () => undefined): NetworkCall[] {
  const calls: NetworkCall[] = [];
  const fetchMock = async (request: Request) => {
    const text = await request.text();
    const call: NetworkCall = { method: request.method, path: new URL(request.url).pathname, authorization: request.headers.get("Authorization"), body: text ? JSON.parse(text) : undefined };
    calls.push(call);
    const reply = await handler(call);
    if (reply === "offline") throw new TypeError("Network request failed");
    const { status, body } = reply ? { status: reply.status, body: reply.body ?? (reply.code ? { error: { code: reply.code, message: "x" } } : undefined) } : defaultReply(call);
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  setApiClientForTests(createClient<paths>({ baseUrl: "https://api.test", fetch: fetchMock as unknown as typeof fetch }));
  return calls;
}

function defaultReply(call: NetworkCall): { status: number; body?: unknown } {
  const slug = /\/clubs\/([^/]+)/.exec(call.path)?.[1] ?? "";
  if (call.method === "GET" && call.path.endsWith(`/clubs/${slug}`)) return { status: 200, body: { name: slug, accentColor: null, timezone: "Europe/Paris", logoUrl: null } };
  if (call.method === "GET" && call.path.endsWith("/account")) return { status: 200, body: { people: [{ ...person(`lic-${slug}`), status: "active" }] } };
  if (call.method === "GET") return { status: 200, body: { people: [person(`lic-${slug}`)] } };
  if (call.path.endsWith("/auth/device-sessions")) return { status: 201, body: { sessionSecret: `bmd_${slug.replace(/-/g, "_")}_bbbbbbbbbbbbbbbbbbbb`, expiresAt: "2099-01-01T00:00:00Z", people: [person(`lic-${slug}`)], redirectPath: null } };
  return { status: 204 };
}

// Dernière valeur de useSession(), affectée dans un effet.
const latest: { current: ReturnType<typeof useSession> | null } = { current: null };
export const session = () => latest.current!;
function Probe() {
  const value = useSession();
  useEffect(() => {
    latest.current = value;
  });
  return null;
}

const appStateHandlers = new Set<(state: string) => void>();

export const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

export async function foreground(): Promise<void> {
  await act(async () => {
    for (const handler of appStateHandlers) handler("active");
  });
  await settle();
}

export const storedState = async (): Promise<SessionState> => parseState(await secureStorage.get(SESSION_KEY));

export async function mountSession(state: SessionState) {
  appStateHandlers.clear();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_type: string, handler: (s: string) => void) => {
    appStateHandlers.add(handler);
    return { remove: () => appStateHandlers.delete(handler) };
  }) as never);
  await secureStorage.set(SESSION_KEY, JSON.stringify(state));
  latest.current = null;
  const view = await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <QueryClientProvider client={new QueryClient()}>
        <SessionProvider>
          <Probe />
          <PushBridge />
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  await waitFor(() => expect(session().status).not.toBe("BOOTING"));
  await settle();
  return view;
}
