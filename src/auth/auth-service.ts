import { ApiError } from "@/api/errors";
import type { DeleteAccountResult, DeviceMeta, DeviceSessionDto } from "@/api/endpoints/auth";
import type { AccountDto, AccountSessionDto } from "@/api/endpoints/account";
import type { Pkce } from "./pkce";
import { parseSsoCallback, SSO_CALLBACK, SsoCancelled } from "./callback";
import { withAccountTokens, withClub, withoutClub, withPeople, type ClubSession, type SessionPerson, type SessionState } from "./session-model";

/**
 * Services d'authentification — sans React, dépendances injectées (testés).
 * Trois entrées, une seule sortie : une session d'appareil dans le trousseau.
 *  1. lien personnel reçu (Universal Link `?token=`) → `bootstrapFromToken` ;
 *  2. lien de connexion à usage unique (`/connexion/code/{code}`) → `loginWithCode` ;
 *  3. « Continuer avec Ball Manager » (Safari + PKCE) → `ssoLogin`.
 */
export interface AuthApi {
  club(clubSlug: string): Promise<{ name: string; accentColor: string | null; timezone: string }>;
  createSession(clubSlug: string, tokens: string[], meta: DeviceMeta): Promise<DeviceSessionDto>;
  exchangeCode(clubSlug: string, code: string, codeVerifier: string | undefined, meta: DeviceMeta): Promise<DeviceSessionDto>;
  session(clubSlug: string, secret: string): Promise<{ people: SessionPerson[] }>;
  logout(clubSlug: string, secret: string): Promise<unknown>;
  addPeople(clubSlug: string, secret: string, tokens: string[]): Promise<{ people: SessionPerson[] }>;
  removePerson(clubSlug: string, secret: string, licencieId: string): Promise<unknown>;
}

/** Comptes (email + mot de passe, docs/ACCOUNTS.md du back). */
export interface AccountServiceApi {
  get(clubSlug: string, accessToken: string): Promise<AccountDto>;
  importDeviceSession(clubSlug: string, accessToken: string, sessionSecret: string): Promise<AccountDto>;
  refresh(refreshToken: string): Promise<AccountSessionDto>;
}

export interface AuthDeps {
  api: AuthApi;
  account?: AccountServiceApi;
  meta: DeviceMeta;
  createPkce(): Promise<Pkce>;
  /** Ouvre ASWebAuthenticationSession ; renvoie l'URL de rappel, ou null si annulé. */
  openAuthSession(url: string, callback: string): Promise<string | null>;
  /** Ferme la feuille ouverte par `openAuthSession` (sans effet si aucune). */
  dismissAuthSession?(): void;
  webUrl: string;
}

/** Suivi de la feuille d'authentification, par jeu de dépendances (sans React ni module natif). */
interface SheetState {
  open: boolean;
  superseded: boolean;
}
const sheets = new WeakMap<AuthDeps, SheetState>();

function sheetOf(deps: AuthDeps): SheetState {
  let sheet = sheets.get(deps);
  if (!sheet) sheets.set(deps, (sheet = { open: false, superseded: false }));
  return sheet;
}

/** Connexion aboutie par lien pendant la feuille : on la ferme, UNE seule fois. */
function closeSheetOnLinkLogin(deps: AuthDeps): void {
  const sheet = sheetOf(deps);
  if (!sheet.open || sheet.superseded) return;
  sheet.superseded = true;
  deps.dismissAuthSession?.();
}

async function toClubSession(deps: AuthDeps, clubSlug: string, dto: DeviceSessionDto): Promise<ClubSession> {
  const club = await deps.api.club(clubSlug).catch(() => null);
  return {
    clubSlug,
    clubName: club?.name ?? clubSlug,
    accentColor: club?.accentColor ?? null,
    timezone: club?.timezone ?? "Europe/Paris",
    secret: dto.sessionSecret,
    people: dto.people,
    activeLicencieId: dto.people[0]?.licencieId ?? null,
  };
}

/** Lien personnel : déjà connecté à ce club → la personne est AJOUTÉE (ex. un autre enfant). */
export async function bootstrapFromToken(deps: AuthDeps, state: SessionState, clubSlug: string, token: string): Promise<SessionState> {
  const existing = state.clubs[clubSlug];
  if (existing) {
    const info = await deps.api.addPeople(clubSlug, existing.secret, [token]);
    const next = withPeople(state, clubSlug, info.people);
    const result = withClub(next, next.clubs[clubSlug]!);
    closeSheetOnLinkLogin(deps);
    return result;
  }
  const next = withClub(state, await toClubSession(deps, clubSlug, await deps.api.createSession(clubSlug, [token], deps.meta)));
  closeSheetOnLinkLogin(deps);
  return next;
}

export async function loginWithCode(deps: AuthDeps, state: SessionState, clubSlug: string, code: string): Promise<{ state: SessionState; redirectPath: string | null }> {
  const dto = await deps.api.exchangeCode(clubSlug, code, undefined, deps.meta);
  const next = withClub(state, await toClubSession(deps, clubSlug, dto));
  closeSheetOnLinkLogin(deps);
  return { state: next, redirectPath: dto.redirectPath };
}

export function ssoUrl(webUrl: string, clubSlug: string, pkce: Pkce, redirectPath?: string | null): string {
  const query = new URLSearchParams({ code_challenge: pkce.challenge, code_challenge_method: "S256", state: pkce.state, redirect_uri: SSO_CALLBACK });
  if (redirectPath) query.set("redirect_path", redirectPath);
  return `${webUrl}/public/${encodeURIComponent(clubSlug)}/auth/app?${query.toString()}`;
}

export type SsoLoginResult =
  | { kind: "signed-in"; state: SessionState; redirectPath: string | null }
  /** Feuille fermée par l'app après une connexion par lien : `state` est celui reçu, inchangé. */
  | { kind: "superseded"; state: SessionState; redirectPath: null };

/**
 * Connexion Safari : annulation par l'utilisateur = `SsoCancelled` (jamais un message d'erreur).
 * Feuille fermée par l'app parce qu'un lien a connecté l'utilisateur = `superseded`.
 */
export async function ssoLogin(deps: AuthDeps, state: SessionState, clubSlug: string, redirectPath?: string | null): Promise<SsoLoginResult> {
  const pkce = await deps.createPkce();
  const sheet = sheetOf(deps);
  sheet.open = true;
  sheet.superseded = false;
  let callbackUrl: string | null;
  try {
    callbackUrl = await deps.openAuthSession(ssoUrl(deps.webUrl, clubSlug, pkce, redirectPath), SSO_CALLBACK);
  } finally {
    sheet.open = false;
  }
  if (!callbackUrl) {
    if (sheet.superseded) {
      sheet.superseded = false;
      return { kind: "superseded", state, redirectPath: null };
    }
    throw new SsoCancelled();
  }
  const { code } = parseSsoCallback(callbackUrl, pkce.state);
  const dto = await deps.api.exchangeCode(clubSlug, code, pkce.verifier, deps.meta);
  return { kind: "signed-in", state: withClub(state, await toClubSession(deps, clubSlug, dto)), redirectPath: dto.redirectPath };
}

/** Un jeton d'accès qui expire dans moins d'une minute est rafraîchi. */
export const ACCOUNT_REFRESH_MARGIN_MS = 60_000;

function activePeopleOf(account: AccountDto): SessionPerson[] {
  return account.people.filter((p) => p.status === "active").map((p) => ({ licencieId: p.licencieId, firstName: p.firstName, lastName: p.lastName, teamId: p.teamId }));
}

export interface AccountLoginResult {
  state: SessionState;
  /** Licenciés actifs du compte dans ce club (0 : rien à ouvrir encore). */
  active: number;
  /** Rattachements en attente de validation du club. */
  pending: number;
}

/**
 * Connexion par compte. Une session d'appareil `bmd_…` déjà présente pour ce
 * club est reprise sur le compte (ses personnes passent sur le compte), puis
 * révoquée. Sans licencié actif, l'état est rendu inchangé.
 */
export async function accountLogin(deps: AuthDeps, state: SessionState, clubSlug: string, dto: AccountSessionDto): Promise<AccountLoginResult> {
  const api = deps.account;
  if (!api) throw new Error("Comptes indisponibles");
  const existing = state.clubs[clubSlug];
  const legacy = existing && !existing.account ? existing : null;
  let account = legacy ? await api.importDeviceSession(clubSlug, dto.accessToken, legacy.secret).catch(() => null) : null;
  account ??= await api.get(clubSlug, dto.accessToken);
  const people = activePeopleOf(account);
  const pending = account.people.filter((p) => p.status === "pending").length;
  if (people.length === 0) return { state, active: 0, pending };
  if (legacy) await deps.api.logout(clubSlug, legacy.secret).catch(() => undefined);
  const club = await deps.api.club(clubSlug).catch(() => null);
  const keepActive = existing?.activeLicencieId && people.some((p) => p.licencieId === existing.activeLicencieId) ? existing.activeLicencieId : (people[0]?.licencieId ?? null);
  const session: ClubSession = {
    clubSlug,
    clubName: club?.name ?? existing?.clubName ?? clubSlug,
    accentColor: club?.accentColor ?? existing?.accentColor ?? null,
    timezone: club?.timezone ?? existing?.timezone ?? "Europe/Paris",
    secret: dto.accessToken,
    account: { refreshToken: dto.refreshToken, expiresAt: dto.expiresAt, email: dto.user.email },
    people,
    activeLicencieId: keepActive,
  };
  closeSheetOnLinkLogin(deps);
  return { state: withClub(state, session), active: people.length, pending };
}

/** Jeton d'accès du compte encore valable au moins une minute, sinon rafraîchi (401 si le compte n'existe plus). */
export async function ensureFreshAccount(deps: AuthDeps, state: SessionState, clubSlug: string, now: number = Date.now()): Promise<SessionState> {
  const session = state.clubs[clubSlug];
  if (!session?.account || !deps.account) return state;
  if (new Date(session.account.expiresAt).getTime() - now > ACCOUNT_REFRESH_MARGIN_MS) return state;
  const fresh = await deps.account.refresh(session.account.refreshToken);
  return withAccountTokens(state, clubSlug, fresh);
}

/**
 * Revalide chaque session. 401 → club oublié sur l'appareil (lien réinitialisé,
 * expiration). Hors ligne / 5xx → session gardée (l'app reste utilisable).
 */
export async function refreshAll(deps: AuthDeps, state: SessionState): Promise<{ state: SessionState; expiredClubs: string[] }> {
  let next = state;
  const expiredClubs: string[] = [];
  for (const session of Object.values(state.clubs)) {
    try {
      let people: SessionPerson[];
      if (session.account && deps.account) {
        next = await ensureFreshAccount(deps, next, session.clubSlug);
        people = activePeopleOf(await deps.account.get(session.clubSlug, next.clubs[session.clubSlug]!.secret));
        // Plus aucun licencié suivi (rattachement retiré par le club) : comme une session refusée.
        if (people.length === 0) throw new ApiError("unauthorized", "Ton compte ne suit plus personne dans ce club.", 401, "NO_LINKED_LICENCIE");
      } else {
        people = (await deps.api.session(session.clubSlug, session.secret)).people;
      }
      next = withPeople(next, session.clubSlug, people);
      const club = await deps.api.club(session.clubSlug).catch(() => null);
      if (club && next.clubs[session.clubSlug]) {
        next = { ...next, clubs: { ...next.clubs, [session.clubSlug]: { ...next.clubs[session.clubSlug]!, clubName: club.name, accentColor: club.accentColor, timezone: club.timezone } } };
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        next = withoutClub(next, session.clubSlug);
        expiredClubs.push(session.clubSlug);
      }
    }
  }
  return { state: next, expiredClubs };
}

/** Déconnexion d'un club : `beforeRevoke` détache d'abord le jeton push (best effort). */
export async function logout(deps: AuthDeps, state: SessionState, clubSlug: string, beforeRevoke?: (session: ClubSession) => Promise<void>): Promise<SessionState> {
  const session = state.clubs[clubSlug];
  if (session) {
    await beforeRevoke?.(session).catch(() => undefined);
    // Compte : rien à révoquer côté serveur pour cet appareil (le jeton expire seul) ; session d'appareil : révoquée.
    if (!session.account) await deps.api.logout(clubSlug, session.secret).catch(() => undefined);
  }
  return withoutClub(state, clubSlug);
}

/** Dernière personne retirée : `leave` est le chemin de déconnexion du club. */
export async function removePerson(deps: AuthDeps, state: SessionState, clubSlug: string, licencieId: string, leave: (deps: AuthDeps, state: SessionState, clubSlug: string) => Promise<SessionState> = logout): Promise<SessionState> {
  const session = state.clubs[clubSlug];
  if (!session) return state;
  const people = session.people.filter((p) => p.licencieId !== licencieId);
  if (people.length === 0) return leave(deps, state, clubSlug);
  await deps.api.removePerson(clubSlug, session.secret, licencieId);
  return withPeople(state, clubSlug, people);
}

export interface DeleteAccountApi {
  deleteAccount(clubSlug: string, secret: string): Promise<DeleteAccountResult>;
}

export interface DeleteAccountOutcome {
  state: SessionState;
  /** Clubs dont la suppression n'a pas eu lieu : leur session est intacte. `expired` : jeton de compte refusé. */
  failed: { clubSlug: string; clubName: string; expired: boolean }[];
  /** Le back a refusé (403 ADMIN_ACCOUNT) : compte administrateur, valable pour tout le compte. La boucle s'est arrêtée. */
  adminRefused: boolean;
}

const isAdminRefusal = (result: DeleteAccountResult): boolean => result.kind === "failed" && result.error.status === 403 && result.error.code === "ADMIN_ACCOUNT";

const accountEmailOf = (session: ClubSession): string | null => session.account?.email?.trim().toLowerCase() || null;

/**
 * Suppression sur CHAQUE club de l'appareil, un club après l'autre (jamais en parallèle).
 * Un club supprimé est retiré de l'état et `onClubRemoved` fait le nettoyage LOCAL.
 *  - Lien personnel : 204 ou 401 (session déjà révoquée) retirent le club ; sinon il reste intact.
 *  - Compte : il est unique pour tous ses clubs. Un 204 vaut pour tous les clubs du même e-mail,
 *    quelle que soit leur réponse. Sans aucun 204, un 401 est un échec : le serveur répond pareil
 *    pour un compte supprimé et pour un jeton expiré, rien ne prouve alors la suppression.
 *  - Les clubs en mode compte passent AVANT les liens personnels : un refus ADMIN_ACCOUNT (403, valable pour
 *    tout le compte) arrête la boucle avant toute suppression d'un lien personnel.
 */
export async function deleteAccount(api: DeleteAccountApi, state: SessionState, onClubRemoved: (next: SessionState, clubSlug: string) => Promise<void>): Promise<DeleteAccountOutcome> {
  let next = state;
  const deletedAccounts = new Set<string>();
  const unresolved: { session: ClubSession; kind: DeleteAccountResult["kind"] }[] = [];
  const remove = async (clubSlug: string) => {
    next = withoutClub(next, clubSlug);
    await onClubRemoved(next, clubSlug);
  };
  let adminRefused = false;
  const sessions = Object.values(state.clubs);
  for (const session of [...sessions.filter((c) => c.account), ...sessions.filter((c) => !c.account)]) {
    const result = await api.deleteAccount(session.clubSlug, session.secret);
    if (isAdminRefusal(result)) {
      adminRefused = true;
      break;
    }
    const email = accountEmailOf(session);
    if (result.kind === "deleted") {
      if (email) deletedAccounts.add(email);
      await remove(session.clubSlug);
    } else if (!session.account && result.kind === "session_invalid") {
      await remove(session.clubSlug);
    } else {
      unresolved.push({ session, kind: result.kind });
    }
  }
  // Après la boucle : le 204 qui prouve la suppression du compte a pu arriver après ces réponses.
  const failed: DeleteAccountOutcome["failed"] = [];
  for (const { session, kind } of unresolved) {
    const email = accountEmailOf(session);
    if (email && deletedAccounts.has(email)) await remove(session.clubSlug);
    else failed.push({ clubSlug: session.clubSlug, clubName: session.clubName, expired: kind === "session_invalid" });
  }
  return { state: next, failed, adminRefused };
}
