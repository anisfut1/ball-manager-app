import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import * as Application from "expo-application";
import * as WebBrowser from "expo-web-browser";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/endpoints/auth";
import { accountApi, type AccountSessionDto } from "@/api/endpoints/account";
import { setCredentialSource } from "@/api/credentials";
import { env } from "@/config/env";
import { clearPendingDestination } from "@/linking/pendingDestination";
import { allowPush, blockPush, detachPush, forgetPushRegistration } from "@/push/registration";
import { createAccountRefresher } from "./account-refresh";
import * as service from "./auth-service";
import { createPkce } from "./pkce";
import { activeClub, activePerson, EMPTY_STATE, hasClubs, mergeRefreshed, withAccountTokens, withActiveClub, withActivePerson, withoutClub, type ClubSession, type SessionPerson, type SessionState } from "./session-model";
import { clearAccountDeletedNotice, markAccountDeleted } from "./account-deleted-notice";
import { createRevocationQueue, revocationFor } from "./revocations";
import { createRefusedClubsRepository, NO_REFUSAL, refusalReducer, type RefusedClub } from "./refused-clubs";
import { createSessionRepository } from "./session-repository";
import type { SsoOutcome } from "./sso-outcome";
import { isSignedIn, sessionReducer, type SessionStatus } from "./session-machine";
import { secureStorage } from "./secure-storage";

const repository = createSessionRepository(secureStorage);
const refusedRepository = createRefusedClubsRepository(secureStorage);

const refresher = createAccountRefresher((refreshToken) => accountApi.refresh(refreshToken));

const revocations = createRevocationQueue({
  storage: secureStorage,
  signOut: (refreshToken) => accountApi.signOut(refreshToken),
  closeLinkSession: (clubSlug, secret) => authApi.logout(clubSlug, secret),
  latestRefreshToken: (refreshToken) => refresher.latest(refreshToken),
  now: Date.now,
  log: (message, context) => console.warn(message, context),
});
const replayRevocations = () => void revocations.flush().catch(() => undefined);

/** Sessions relues, moins les clubs dont la déconnexion a été interrompue. */
async function loadSessions(): Promise<SessionState | null> {
  const loaded = await repository.tryLoad();
  if (!loaded) return null;
  const state = await revocations.withoutPending(loaded);
  // Écriture refusée : le démarrage continue, le club reste simplement absent à l'écran.
  if (state !== loaded) await repository.save(state).catch(() => undefined);
  return state;
}

const deps: service.AuthDeps = {
  api: authApi,
  account: { ...accountApi, refresh: (refreshToken) => refresher.refresh(refreshToken) },
  meta: { appVersion: Application.nativeApplicationVersion ?? undefined, deviceLabel: "iPhone" },
  createPkce: () => createPkce(),
  openAuthSession: async (url, callback) => {
    // Partage les cookies de Safari (déjà connecté sur le site → un geste).
    const result = await WebBrowser.openAuthSessionAsync(url, callback, { preferEphemeralSession: false });
    return result.type === "success" ? result.url : null;
  },
  dismissAuthSession: () => WebBrowser.dismissAuthSession(),
  webUrl: env.webUrl,
};

export interface SessionContextValue {
  status: SessionStatus;
  signedIn: boolean;
  state: SessionState;
  club: ClubSession | null;
  person: SessionPerson | null;
  /** Clubs dont la session a été refusée par le back, jusqu'à nouvelle identification ou fermeture de l'avis (persistés). */
  refusedClubs: RefusedClub[];
  /** Ferme l'avis d'un club refusé. */
  dismissRefusal(clubSlug: string): void;
  /** Club ACTIF dont la session vient d'être refusée : on y renvoie vers son identification (null : aucun, ou déjà fait). */
  refusalRedirect: string | null;
  /** L'identification du club refusé est à l'écran : il ne faut plus y renvoyer. */
  acknowledgeRedirect(): void;
  bootstrapFromToken(clubSlug: string, token: string): Promise<void>;
  /** Connexion par compte (email + mot de passe) : ouvre le club si le compte y suit au moins un licencié. */
  accountLogin(clubSlug: string, dto: AccountSessionDto): Promise<{ active: number; pending: number }>;
  /** Jeton d'accès du compte pour ce club (rafraîchi si besoin), ou null. */
  accountToken(clubSlug: string): Promise<string | null>;
  loginWithCode(clubSlug: string, code: string): Promise<string | null>;
  ssoLogin(clubSlug: string, redirectPath?: string | null): Promise<SsoOutcome>;
  logout(clubSlug: string): Promise<void>;
  /** Supprime le compte sur TOUS les clubs de l'appareil, un par un. Une seule séquence à la fois. */
  deleteAccount(): Promise<service.DeleteAccountOutcome>;
  removePerson(clubSlug: string, licencieId: string): Promise<void>;
  setActivePerson(licencieId: string): Promise<void>;
  setActiveClub(clubSlug: string): Promise<void>;
  refresh(): Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Au lancement : trousseau → restauration → app (immédiat, hors ligne
 * compris) → revalidation en arrière-plan. Pas de flash login → home → login :
 * le splash reste affiché tant que l'état est BOOTING.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [machine, dispatch] = useReducer(sessionReducer, { status: "BOOTING", state: EMPTY_STATE });
  // Source de vérité synchrone pour les actions : chaque changement d'état passe
  // par `persist` (ou l'amorçage) AVANT le dispatch, le ref est donc toujours à jour.
  const stateRef = useRef<SessionState>(EMPTY_STATE);
  const [refusal, dispatchRefusal] = useReducer(refusalReducer, NO_REFUSAL);
  // La liste n'est écrite qu'une fois relue (sinon le démarrage écraserait la liste persistée).
  const refusalLoaded = useRef(false);
  const deletion = useRef<Promise<service.DeleteAccountOutcome> | null>(null);
  // Un seul rafraîchissement de jeton de compte à la fois par club.
  const refreshing = useRef(new Map<string, Promise<string | null>>());

  // Incrémenté à chaque connexion et déconnexion d'un club : un travail commencé avant est périmé.
  const epochs = useRef(new Map<string, number>());
  const epochOf = useCallback((slug: string) => epochs.current.get(slug) ?? 0, []);
  const newEpoch = useCallback(
    (slug: string) => {
      epochs.current.set(slug, epochOf(slug) + 1);
      refreshing.current.delete(slug);
    },
    [epochOf],
  );

  const persist = useCallback(async (next: SessionState) => {
    stateRef.current = next;
    await repository.save(next);
  }, []);

  const refresh = useCallback(async () => {
    dispatch({ type: "REFRESH_STARTED" });
    const before = stateRef.current;
    const started = new Map(Object.keys(before.clubs).map((slug) => [slug, epochOf(slug)]));
    const result = await service.refreshAll(deps, before);
    const unchanged = (slug: string) => epochOf(slug) === started.get(slug);
    const expiredClubs = result.expiredClubs.filter(unchanged);
    const state = mergeRefreshed(stateRef.current, before, result.state, unchanged);
    if (expiredClubs.length > 0) dispatchRefusal({ type: "REFUSED", clubs: expiredClubs.map((clubSlug) => ({ clubSlug, clubName: before.clubs[clubSlug]?.clubName ?? clubSlug })) });
    await persist(state);
    for (const slug of expiredClubs) queryClient.removeQueries({ predicate: (q) => q.queryKey.includes(slug) });
    dispatch({ type: "REFRESHED", state, expiredClubs, redirectTo: before.active && expiredClubs.includes(before.active) ? before.active : undefined });
  }, [persist, queryClient, epochOf]);

  // Trousseau illisible au démarrage (appareil verrouillé…) : « illisible » n'est PAS « aucune session ».
  // Le dépôt refuse alors toute écriture (rien n'est écrasé) et l'app retente au retour au premier plan
  // et à intervalle régulier jusqu'à relire les VRAIES sessions (A2, docs/AUDIT_SECURITE_2026-11.md).
  const [storageBlocked, setStorageBlocked] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const loaded = await loadSessions();
      if (!alive) return;
      if (!loaded) {
        // Démarre comme « non connecté », sans rien écrire ; la liste des refus n'est pas non plus écrite (non relue).
        stateRef.current = EMPTY_STATE;
        dispatch({ type: "BOOTED", state: EMPTY_STATE });
        setStorageBlocked(true);
        return;
      }
      const refused = await refusedRepository.load();
      if (!alive) return;
      stateRef.current = loaded;
      refusalLoaded.current = true;
      dispatchRefusal({ type: "LOADED", clubs: refused });
      dispatch({ type: "BOOTED", state: loaded });
      replayRevocations();
      if (Object.keys(loaded.clubs).length > 0) await refresh();
    })();
    return () => {
      alive = false;
    };
  }, [refresh]);

  useEffect(() => {
    if (!storageBlocked) return;
    let alive = true;
    let running = false;
    const retry = async () => {
      if (running || !alive) return;
      running = true;
      try {
        const loaded = await loadSessions();
        if (!loaded || !alive) return;
        const refused = await refusedRepository.load();
        if (!alive) return;
        stateRef.current = loaded;
        refusalLoaded.current = true;
        dispatchRefusal({ type: "LOADED", clubs: refused });
        dispatch({ type: "BOOTED", state: loaded });
        setStorageBlocked(false);
        if (Object.keys(loaded.clubs).length > 0) await refresh();
      } finally {
        running = false;
      }
    };
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") void retry();
    });
    const timer = setInterval(() => void retry(), 5000);
    return () => {
      alive = false;
      subscription.remove();
      clearInterval(timer);
    };
  }, [storageBlocked, refresh]);

  // Révocations en attente : rejouées à chaque retour au premier plan (et au lancement, ci-dessus).
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") replayRevocations();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (refusalLoaded.current) void refusedRepository.save(refusal.clubs).catch(() => undefined);
  }, [refusal.clubs]);

  /** Jeton de compte frais pour ce club (single-flight) ; persiste le nouveau jeton. */
  const freshSecretFor = useCallback(
    (slug: string): Promise<string | null> => {
      const session = stateRef.current.clubs[slug];
      if (!session?.account) return Promise.resolve(null);
      const inflight = refreshing.current.get(slug);
      if (inflight) return inflight;
      const run = (async () => {
        const before = stateRef.current;
        const epoch = epochOf(slug);
        const fresh = await service.ensureFreshAccount(deps, before, slug);
        // Club quitté ou reconnecté pendant l'appel : rien n'est réécrit.
        if (epochOf(slug) !== epoch) return null;
        const renewed = fresh.clubs[slug];
        if (fresh !== before && renewed?.account) {
          const next = withAccountTokens(stateRef.current, slug, { accessToken: renewed.secret, refreshToken: renewed.account.refreshToken, expiresAt: renewed.account.expiresAt });
          await persist(next);
          dispatch({ type: "UPDATED", state: next });
        }
        return renewed?.secret ?? null;
      })()
        .catch(() => null)
        .finally(() => {
          if (refreshing.current.get(slug) === run) refreshing.current.delete(slug);
        });
      refreshing.current.set(slug, run);
      return run;
    },
    [persist, epochOf],
  );

  // Le client API lit le secret ici ; un 401 « session invalide » retire le club.
  useEffect(() => {
    setCredentialSource({
      secretFor: (slug) => stateRef.current.clubs[slug]?.secret ?? null,
      freshSecretFor,
      onSessionInvalid: (slug) => {
        const refused = stateRef.current.clubs[slug];
        if (!refused) return;
        const wasActive = stateRef.current.active === slug;
        dispatchRefusal({ type: "REFUSED", clubs: [{ clubSlug: slug, clubName: refused.clubName }] });
        const next = withoutClub(stateRef.current, slug);
        void persist(next).catch(() => undefined);
        queryClient.removeQueries({ predicate: (q) => q.queryKey.includes(slug) });
        dispatch({ type: "SESSION_INVALID", state: next, redirectTo: wasActive ? slug : undefined });
      },
    });
    return () => setCredentialSource(null);
  }, [persist, queryClient, freshSecretFor]);

  /** Partie LOCALE du retrait d'un club (aucun appel serveur) : trousseau, cache, destination en attente. */
  const clearClubLocally = useCallback(
    async (next: SessionState, clubSlug: string) => {
      await persist(next);
      queryClient.removeQueries({ predicate: (q) => q.queryKey.includes(clubSlug) });
      if (!hasClubs(next)) {
        queryClient.clear();
        clearPendingDestination();
      }
    },
    [persist, queryClient],
  );

  /** Déconnexion d'un club : immédiate sur le téléphone, la révocation part ensuite en fond. */
  const leaveClub = useCallback(
    async (clubSlug: string): Promise<SessionState> => {
      const session = stateRef.current.clubs[clubSlug];
      if (!session) return stateRef.current;
      // 1. écouteur coupé, 2. révocation mémorisée, 3. effacement local, 4. appels serveur en fond.
      blockPush(clubSlug);
      newEpoch(clubSlug);
      const refreshToken = session.account?.refreshToken;
      if (refreshToken) refresher.retire(refreshToken);
      await revocations.add(revocationFor(session, Date.now()));
      // Un rafraîchissement déjà parti peut encore donner un jeton plus récent : il est mémorisé.
      if (refreshToken) void refresher.latest(refreshToken).then((latest) => (latest === refreshToken ? undefined : revocations.replaceSecret(refreshToken, latest)));
      const next = withoutClub(stateRef.current, clubSlug);
      await clearClubLocally(next, clubSlug);
      void detachPush(session)
        .catch(() => undefined)
        .then(replayRevocations);
      return next;
    },
    [clearClubLocally, newEpoch],
  );

  const signIn = useCallback(
    async (next: SessionState, clubSlug: string) => {
      newEpoch(clubSlug);
      allowPush(clubSlug);
      // Nouvelle session : le jeton est à renvoyer, même s'il n'a pas changé (effet de PushBridge).
      forgetPushRegistration(clubSlug);
      clearAccountDeletedNotice();
      dispatchRefusal({ type: "SIGNED_IN", clubSlug });
      await persist(next);
      dispatch({ type: "SIGNED_IN", state: next });
    },
    [persist, newEpoch],
  );

  const value = useMemo<SessionContextValue>(() => {
    const club = activeClub(machine.state);
    return {
      status: machine.status,
      signedIn: isSignedIn(machine.status),
      state: machine.state,
      club,
      person: club ? activePerson(club) : null,
      refusedClubs: refusal.clubs,
      dismissRefusal: (clubSlug) => dispatchRefusal({ type: "DISMISSED", clubSlug }),
      refusalRedirect: machine.redirect ?? null,
      acknowledgeRedirect: () => dispatch({ type: "REDIRECT_DONE" }),
      refresh,
      async bootstrapFromToken(clubSlug, token) {
        await signIn(await service.bootstrapFromToken(deps, stateRef.current, clubSlug, token), clubSlug);
      },
      async accountLogin(clubSlug, dto) {
        const result = await service.accountLogin(deps, stateRef.current, clubSlug, dto);
        if (result.active > 0) await signIn(result.state, clubSlug);
        return { active: result.active, pending: result.pending };
      },
      accountToken: freshSecretFor,
      async loginWithCode(clubSlug, code) {
        const result = await service.loginWithCode(deps, stateRef.current, clubSlug, code);
        await signIn(result.state, clubSlug);
        return result.redirectPath;
      },
      async ssoLogin(clubSlug, redirectPath) {
        const result = await service.ssoLogin(deps, stateRef.current, clubSlug, redirectPath);
        // Relayé par un lien (feuille fermée) : la session est déjà établie par /lien ou /code.
        if (result.kind === "superseded") return { kind: "superseded" };
        await signIn(result.state, clubSlug);
        return { kind: "signed-in", redirectPath: result.redirectPath };
      },
      async logout(clubSlug) {
        const next = await leaveClub(clubSlug);
        dispatch({ type: "SIGNED_OUT", state: next });
      },
      deleteAccount() {
        // Double appui : la séquence en cours est renvoyée, jamais relancée.
        if (deletion.current) return deletion.current;
        const run = (async () => {
          // Compte : DELETE …/account ; session d'appareil : DELETE …/auth/me.
          const api: service.DeleteAccountApi = {
            deleteAccount: (slug, secret) => (stateRef.current.clubs[slug]?.account ? accountApi.deleteAccount(slug, secret) : authApi.deleteAccount(slug, secret)),
          };
          const outcome = await service.deleteAccount(api, stateRef.current, async (next, clubSlug) => {
            forgetPushRegistration(clubSlug);
            await clearClubLocally(next, clubSlug);
          });
          if (outcome.failed.length === 0 && !outcome.adminRefused) markAccountDeleted();
          dispatch({ type: "SIGNED_OUT", state: outcome.state });
          return outcome;
        })().finally(() => {
          deletion.current = null;
        });
        deletion.current = run;
        return run;
      },
      async removePerson(clubSlug, licencieId) {
        const next = await service.removePerson(deps, stateRef.current, clubSlug, licencieId, (_deps, _state, slug) => leaveClub(slug));
        await persist(next);
        await queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes(clubSlug) });
        dispatch({ type: next.clubs[clubSlug] ? "UPDATED" : "SIGNED_OUT", state: next });
      },
      async setActivePerson(licencieId) {
        const current = activeClub(stateRef.current);
        if (!current) return;
        const next = withActivePerson(stateRef.current, current.clubSlug, licencieId);
        await persist(next);
        dispatch({ type: "UPDATED", state: next });
      },
      async setActiveClub(clubSlug) {
        if (stateRef.current.active === clubSlug) return;
        const next = withActiveClub(stateRef.current, clubSlug);
        await persist(next);
        dispatch({ type: "UPDATED", state: next });
      },
    };
  }, [machine, refusal.clubs, clearClubLocally, persist, queryClient, refresh, signIn, freshSecretFor, leaveClub]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession hors de SessionProvider");
  return value;
}

/** Club actif garanti (écrans sous le garde d'authentification). */
export function useActiveClub(): ClubSession {
  const { club } = useSession();
  if (!club) throw new Error("Aucun club actif");
  return club;
}
