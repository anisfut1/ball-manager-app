import createClient from "openapi-fetch";
import type { paths } from "../generated/schema";
import { setApiClientForTests } from "../client";
import { setCredentialSource } from "../credentials";
import { clubSpaceApi } from "./clubSpace";
import { teamLifeApi } from "./teamLife";

// Données fictives uniquement : le réseau est simulé.
const SECRET = "bmd_test";
const OTHER = "test-token-other";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

function install() {
  const requests: Request[] = [];
  const fetchMock = async (input: Request) => {
    requests.push(input);
    const { pathname } = new URL(input.url);
    if (pathname.endsWith("/matches")) return json({ matches: [], pagination: { total: 0 } });
    if (pathname.endsWith("/standings")) return json({ standings: [] });
    if (pathname.endsWith("/documents")) return json({ documents: [] });
    if (pathname.endsWith("/teams")) return json([]);
    return json({});
  };
  setApiClientForTests(createClient<paths>({ baseUrl: "https://api.test", fetch: fetchMock as unknown as typeof fetch }));
  return requests;
}

const withSessions = (secrets: Record<string, string>) => setCredentialSource({ secretFor: (slug) => secrets[slug] ?? null, onSessionInvalid: () => undefined });

afterEach(() => {
  setApiClientForTests(null);
  setCredentialSource(null);
});

const CALLS: [string, (slug: string) => Promise<unknown>][] = [
  ["player", (s) => clubSpaceApi.player(s, "lic-1")],
  ["tableLeaderboard", (s) => clubSpaceApi.tableLeaderboard(s)],
  ["matches", (s) => clubSpaceApi.matches(s, {})],
  ["allMatches", (s) => clubSpaceApi.allMatches(s, {})],
  ["matchDetails", (s) => teamLifeApi.matchDetails(s, "match-1")],
];

describe.each(CALLS)("%s : preuve du membre", (_name, run) => {
  it("avec une session pour ce club : Authorization Bearer", async () => {
    const requests = install();
    withSessions({ "club-a": SECRET });
    await run("club-a");
    expect(requests[0]!.headers.get("authorization")).toBe(`Bearer ${SECRET}`);
  });

  it("avec un jeton de compte : Authorization Bearer <jeton>", async () => {
    const requests = install();
    withSessions({ "club-a": "test-token-account" });
    await run("club-a");
    expect(requests[0]!.headers.get("authorization")).toBe("Bearer test-token-account");
  });

  it("sans session : aucun en-tête d'authentification", async () => {
    const requests = install();
    withSessions({});
    await run("club-a");
    expect(requests[0]!.headers.get("authorization")).toBeNull();
    expect(requests[0]!.headers.get("x-bm-as")).toBeNull();
  });

  it("session d'un autre club seulement : aucun en-tête pour ce club", async () => {
    const requests = install();
    withSessions({ "club-b": OTHER });
    await run("club-a");
    expect(requests[0]!.headers.get("authorization")).toBeNull();
  });
});

describe("sentinelle : autres appels publics inchangés", () => {
  it("standings, matchDocuments et teams n'envoient aucun en-tête", async () => {
    const requests = install();
    withSessions({ "club-a": SECRET });
    await clubSpaceApi.standings("club-a");
    await clubSpaceApi.matchDocuments("club-a", "match-1");
    await teamLifeApi.teams("club-a");
    expect(requests).toHaveLength(3);
    for (const r of requests) expect(r.headers.get("authorization")).toBeNull();
  });
});
