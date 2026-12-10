import { z } from "zod";
import { ApiError } from "@/api/errors";
import type { SecretStorage } from "@/auth/secure-storage";

/**
 * Session d'ADMINISTRATION du club (2026-10-22) : compte du site,
 * `club_admin` de ce club, obtenu par `POST …/auth/admin-session` (le
 * serveur vérifie le mot de passe et le rôle). Gardée dans le Keychain, une
 * par club, séparée de la session d'appareil du licencié. Modèle PUR, testé.
 */
const AdminSessionSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresAt: z.string(),
  clubId: z.string().min(1),
  email: z.string().nullable(),
  /** Accès par le COMPTE connecté de l'app (jamais stocké : rien à déconnecter ici). */
  viaAccount: z.boolean().optional(),
});

export type AdminSession = z.infer<typeof AdminSessionSchema>;

/** Rafraîchi un peu avant l'expiration du jeton d'accès (1 h côté Supabase). */
export const REFRESH_MARGIN_MS = 2 * 60_000;

const keyFor = (clubSlug: string) => `bm.admin.${clubSlug}`;

export async function readAdminSession(storage: SecretStorage, clubSlug: string): Promise<AdminSession | null> {
  const raw = await storage.get(keyFor(clubSlug));
  if (!raw) return null;
  try {
    const parsed = AdminSessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writeAdminSession(storage: SecretStorage, clubSlug: string, session: AdminSession): Promise<void> {
  await storage.set(keyFor(clubSlug), JSON.stringify(AdminSessionSchema.parse(session)));
}

export async function clearAdminSession(storage: SecretStorage, clubSlug: string): Promise<void> {
  await storage.remove(keyFor(clubSlug));
}

export function needsRefresh(session: AdminSession, now: number): boolean {
  const expiresAt = Date.parse(session.expiresAt);
  return !Number.isFinite(expiresAt) || expiresAt - now < REFRESH_MARGIN_MS;
}

/** Un seul rafraîchissement à la fois par club (plusieurs écrans peuvent demander en même temps). */
const inFlight = new Map<string, Promise<AdminSession | null>>();

/**
 * Session utilisable maintenant : rafraîchie si besoin. Rafraîchissement
 * refusé (session expirée, rôle retiré) : la session est effacée et `null`
 * est renvoyé — l'écran redemande la connexion. Coupure réseau : l'erreur
 * remonte, la session est gardée.
 */
export async function validAdminSession(
  storage: SecretStorage,
  clubSlug: string,
  refresh: (refreshToken: string) => Promise<AdminSession>,
  now: number = Date.now(),
): Promise<AdminSession | null> {
  const session = await readAdminSession(storage, clubSlug);
  if (!session || !needsRefresh(session, now)) return session;
  const pending = inFlight.get(clubSlug);
  if (pending) return pending;
  const run = (async () => {
    try {
      const next = await refresh(session.refreshToken);
      await writeAdminSession(storage, clubSlug, next);
      return next;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await clearAdminSession(storage, clubSlug);
        return null;
      }
      throw error;
    } finally {
      inFlight.delete(clubSlug);
    }
  })();
  inFlight.set(clubSlug, run);
  return run;
}

/**
 * Accès DIRECT à l'administration (2026-12-10, retour du club : « ça doit
 * marcher direct si on a le bouton ») : l'app connectée avec un compte
 * `club_admin` de ce club réutilise le jeton de ce compte, sans second
 * formulaire. Le serveur donne le `clubId` (ou 403 pour un autre compte) ;
 * réponse gardée 5 min, le serveur revérifie le rôle à chaque appel.
 */
export const ACCOUNT_ADMIN_TTL_MS = 5 * 60_000;

export interface AccountAdminDeps {
  /** Jeton frais du compte de l'app pour ce club (null : pas de compte, session d'appareil). */
  accountToken: () => Promise<string | null>;
  /** `GET …/auth/admin-session/account` : clubId si le compte est admin de ce club. */
  lookup: () => Promise<{ clubId: string; email: string | null }>;
}

const accountAdmins = new Map<string, { at: number; subject: string | null; admin: { clubId: string; email: string | null } | null }>();

/** Compte du jeton (claim `sub`), pour ne jamais réutiliser la réponse d'un autre compte. Lecture seule : le serveur vérifie la signature. */
export function tokenSubject(token: string): string | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const json = globalThis.atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

export function forgetAccountAdmin(clubSlug?: string): void {
  if (clubSlug) accountAdmins.delete(clubSlug);
  else accountAdmins.clear();
}

export async function accountAdminSession(clubSlug: string, deps: AccountAdminDeps, now: number = Date.now()): Promise<AdminSession | null> {
  const token = await deps.accountToken();
  if (!token) return null;
  const subject = tokenSubject(token);
  let entry = accountAdmins.get(clubSlug);
  if (!entry || entry.subject !== subject || now - entry.at > ACCOUNT_ADMIN_TTL_MS) {
    try {
      entry = { at: now, subject, admin: await deps.lookup() };
    } catch (error) {
      // Compte non admin (403), jeton refusé (401) ou serveur sans cette route (404) : formulaire de connexion.
      if (error instanceof ApiError && [401, 403, 404].includes(error.status)) entry = { at: now, subject, admin: null };
      else throw error;
    }
    accountAdmins.set(clubSlug, entry);
  }
  if (!entry.admin) return null;
  return { accessToken: token, refreshToken: "", expiresAt: "", clubId: entry.admin.clubId, email: entry.admin.email, viaAccount: true };
}
