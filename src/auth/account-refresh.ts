import type { AccountSessionDto } from "@/api/endpoints/account";

/** Jeton d'une session qu'on ferme : il ne doit plus jamais être rafraîchi. */
export class RetiredRefreshTokenError extends Error {
  constructor() {
    super("Session en cours de fermeture");
    this.name = "RetiredRefreshTokenError";
  }
}

/**
 * Passage UNIQUE vers `/v1/account/refresh` : un seul appel à la fois par jeton, le successeur
 * de chaque jeton est mémorisé, et un jeton retiré (déconnexion) n'est plus jamais rafraîchi.
 */
export function createAccountRefresher(call: (refreshToken: string) => Promise<AccountSessionDto>) {
  const inflight = new Map<string, Promise<AccountSessionDto>>();
  const successor = new Map<string, string>();
  const retired = new Set<string>();

  return {
    refresh(token: string): Promise<AccountSessionDto> {
      const running = inflight.get(token);
      if (running) return running;
      if (retired.has(token)) return Promise.reject(new RetiredRefreshTokenError());
      const run = call(token)
        .then((dto) => {
          if (dto.refreshToken !== token) {
            successor.set(token, dto.refreshToken);
            if (retired.has(token)) retired.add(dto.refreshToken);
          }
          return dto;
        })
        .finally(() => inflight.delete(token));
      inflight.set(token, run);
      return run;
    },
    retire(token: string): void {
      for (let current: string | undefined = token; current; current = successor.get(current)) retired.add(current);
    },
    /** Dernier jeton reçu pour cette session, après la fin d'un rafraîchissement en cours. */
    async latest(token: string): Promise<string> {
      let current = token;
      for (;;) {
        await inflight.get(current)?.catch(() => undefined);
        const next = successor.get(current);
        if (!next) return current;
        current = next;
      }
    },
  };
}
