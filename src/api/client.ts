import createClient from "openapi-fetch";
import { requireApiUrl } from "@/config/env";
import type { paths } from "./generated/schema";
import { ApiError, apiErrorFrom, networkError } from "./errors";
import { credentialHeaders, refreshAuthorization, reportSessionInvalid } from "./credentials";

/**
 * Client UNIQUE vers ball-manager-back, typé par le contrat OpenAPI généré
 * (`npm run api:generate`). Les écrans n'appellent jamais `fetch` : ils
 * passent par src/api/endpoints.ts + TanStack Query.
 */
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Envoi sur FBI (dérogation officielle, réponse) : connexion + envoi, ou
 * attente du poste du club (jusqu'à 2 min côté serveur). 20 s coupait des
 * envois pourtant réussis (constaté le 2026-10-20, match n°9327).
 */
const FBI_WRITE_TIMEOUT_MS = 150_000;

/**
 * Administration (2026-10-22) : synchro FFBB, traitement des jobs FBI,
 * vérification de toutes les dérogations — jusqu'à ~4-5 min côté serveur
 * (plafond Vercel 300 s), même délai que le site.
 */
const ADMIN_LONG_TIMEOUT_MS = 280_000;

/** Fermeture d'une session de compte : délai imposé par le contrat de POST /v1/account/sign-out. */
const SIGN_OUT_TIMEOUT_MS = 45_000;

function timeoutFetch(timeoutMs: number) {
  return (input: Request): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(new Request(input, { signal: controller.signal })).finally(() => clearTimeout(timer));
  };
}

type Client = ReturnType<typeof createClient<paths>>;

/** Client typé + rafraîchissement du jeton de compte avant chaque requête (voir credentials.ts). */
function makeClient(timeoutMs: number): Client {
  const created = createClient<paths>({ baseUrl: requireApiUrl(), fetch: timeoutFetch(timeoutMs) });
  created.use({ onRequest: ({ request }) => refreshAuthorization(request) });
  return created;
}

let client: Client | null = null;
let fbiWriteClient: Client | null = null;
let adminLongClient: Client | null = null;
let signOutClient: Client | null = null;
let testClient: Client | null = null;

export function api() {
  if (testClient) return testClient;
  if (!client) client = makeClient(REQUEST_TIMEOUT_MS);
  return client;
}

/** Même API, délai long : écritures sur FBI uniquement. */
export function fbiWriteApi() {
  if (testClient) return testClient;
  if (!fbiWriteClient) fbiWriteClient = makeClient(FBI_WRITE_TIMEOUT_MS);
  return fbiWriteClient;
}

/** Même API, délai de 280 s : opérations d'administration longues (FFBB, FBI). */
export function adminLongApi() {
  if (testClient) return testClient;
  if (!adminLongClient) adminLongClient = makeClient(ADMIN_LONG_TIMEOUT_MS);
  return adminLongClient;
}

/** Même API, délai de 45 s : fermeture de session. */
export function signOutApi() {
  if (testClient) return testClient;
  if (!signOutClient) signOutClient = makeClient(SIGN_OUT_TIMEOUT_MS);
  return signOutClient;
}

/** Réservé aux tests : client avec un `fetch` simulé. */
export function setApiClientForTests(next: Client | null): void {
  testClient = next;
}

/** En-têtes d'authentification de la session d'appareil du club (+ personne active). */
export function auth(clubSlug: string, actAs?: string | null) {
  return credentialHeaders(clubSlug, actAs);
}

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Exécute un appel et renvoie `data`, ou lève une ApiError humaine.
 * 401 « session invalide » : signale au SessionProvider (état EXPIRED).
 */
export async function call<T>(clubSlug: string | null, run: () => Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await run();
  } catch (cause) {
    throw networkError(cause);
  }
  if (result.response.ok) return result.data as T;
  const error = apiErrorFrom(result.response.status, result.error);
  if (clubSlug && error.sessionExpired) reportSessionInvalid(clubSlug);
  throw error;
}

export { ApiError };
