import { z } from "zod";
import { ApiError } from "@/api/errors";
import type { SecretStorage } from "./secure-storage";
import { withoutClub, type ClubSession, type SessionState } from "./session-model";

/**
 * Sessions quittées dont le serveur n'a pas encore confirmé la fermeture. Rejouées au lancement
 * et au retour au premier plan, sans jamais rétablir de session dans l'app. Les secrets restent
 * dans le trousseau et ne sont jamais journalisés.
 */
export const REVOCATIONS_ENTRY = "bm.revocations.v1";
/** 8 entrées restent sous les 2048 octets que certaines versions d'iOS refusaient. */
export const MAX_REVOCATIONS = 8;
export const MAX_REVOCATION_AGE_MS = 30 * 24 * 3_600_000;

const RevocationSchema = z.object({
  type: z.enum(["account", "link"]),
  clubSlug: z.string(),
  /** Compte : dernier jeton de rafraîchissement connu ; lien personnel : secret `bmd_…`. */
  secret: z.string().min(1),
  createdAt: z.number(),
});
export type Revocation = z.infer<typeof RevocationSchema>;

export interface RevocationDeps {
  storage: SecretStorage;
  signOut(refreshToken: string): Promise<unknown>;
  closeLinkSession(clubSlug: string, secret: string): Promise<unknown>;
  latestRefreshToken(token: string): Promise<string>;
  now(): number;
  log(message: string, context: { clubSlug: string }): void;
}

const credentialOf = (session: ClubSession) => session.account?.refreshToken ?? session.secret;

export function revocationFor(session: ClubSession, createdAt: number): Revocation {
  return { type: session.account ? "account" : "link", clubSlug: session.clubSlug, secret: credentialOf(session), createdAt };
}

const idOf = (entry: Revocation) => `${entry.type}:${entry.clubSlug}:${entry.createdAt}`;

function parse(raw: string | null): Revocation[] {
  if (!raw) return [];
  try {
    const result = z.array(RevocationSchema).safeParse(JSON.parse(raw));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

/** `true` : la session n'existe plus (ou ne pourra jamais être fermée), l'entrée est à supprimer. */
function isSettled(entry: Revocation, error: unknown, log: RevocationDeps["log"]): boolean {
  if (!(error instanceof ApiError)) return false;
  if (entry.type === "link") return error.status === 401;
  if (error.status !== 400) return false;
  if (error.code === "BAD_REQUEST") {
    log("[révocation] requête refusée (BAD_REQUEST), entrée abandonnée", { clubSlug: entry.clubSlug });
    return true;
  }
  return error.code === "INVALID_REFRESH_TOKEN";
}

export function createRevocationQueue(deps: RevocationDeps) {
  /** Entrées que le trousseau a refusé d'écrire : gardées le temps du lancement. */
  let unsaved: Revocation[] = [];
  let writes: Promise<unknown> = Promise.resolve();
  let running: Promise<void> | null = null;
  let again = false;

  /** Écritures en série. Une lecture en erreur lève : rien n'est écrasé. */
  function update(change: (entries: Revocation[]) => Revocation[]): Promise<void> {
    const run = writes.then(async () => {
      const next = change(parse(await deps.storage.get(REVOCATIONS_ENTRY)));
      if (next.length > 0) await deps.storage.set(REVOCATIONS_ENTRY, JSON.stringify(next));
      else await deps.storage.remove(REVOCATIONS_ENTRY);
    });
    writes = run.catch(() => undefined);
    return run;
  }

  async function list(): Promise<Revocation[]> {
    await writes;
    const stored = await deps.storage.get(REVOCATIONS_ENTRY).then(parse, () => []);
    return [...stored, ...unsaved];
  }

  async function remove(entry: Revocation): Promise<void> {
    unsaved = unsaved.filter((e) => idOf(e) !== idOf(entry));
    await update((entries) => entries.filter((e) => idOf(e) !== idOf(entry))).catch(() => undefined);
  }

  async function replaceSecret(from: string, to: string): Promise<void> {
    const swap = (entries: Revocation[]) => entries.map((e) => (e.secret === from ? { ...e, secret: to } : e));
    unsaved = swap(unsaved);
    await update(swap).catch(() => undefined);
  }

  async function attempt(entry: Revocation): Promise<void> {
    if (deps.now() - entry.createdAt > MAX_REVOCATION_AGE_MS) return remove(entry);
    try {
      if (entry.type === "link") {
        await deps.closeLinkSession(entry.clubSlug, entry.secret);
      } else {
        const token = await deps.latestRefreshToken(entry.secret);
        if (token !== entry.secret) await replaceSecret(entry.secret, token);
        await deps.signOut(token);
      }
    } catch (error) {
      if (!isSettled(entry, error, deps.log)) return;
    }
    await remove(entry);
  }

  return {
    list,
    replaceSecret,
    async add(entry: Revocation): Promise<void> {
      await update((entries) => [...entries, entry].slice(-MAX_REVOCATIONS)).catch(() => {
        unsaved = [...unsaved, entry].slice(-MAX_REVOCATIONS);
      });
    },
    /** Un seul rejeu à la fois ; les entrées ajoutées entre-temps sont traitées avant de rendre la main. */
    flush(): Promise<void> {
      again = true;
      running ??= (async () => {
        const tried = new Set<string>();
        while (again) {
          again = false;
          for (const entry of await list()) {
            if (tried.has(idOf(entry))) continue;
            tried.add(idOf(entry));
            await attempt(entry);
          }
        }
      })().finally(() => {
        running = null;
      });
      return running;
    },
    /** État relu au lancement : un club dont la déconnexion a été interrompue n'est pas rouvert. */
    async withoutPending(state: SessionState): Promise<SessionState> {
      const pending = new Set((await list()).map((e) => e.secret));
      return Object.values(state.clubs).reduce((next, session) => (pending.has(credentialOf(session)) ? withoutClub(next, session.clubSlug) : next), state);
    },
  };
}
