import { useSession } from "./SessionProvider";

/**
 * L'app envoie-t-elle une preuve de membre pour ce club ? Même source que
 * `secretFor` (credentials.ts) : une session existe pour ce club. Sans preuve,
 * le back renvoie une version réduite (identifiants de mineurs non navigables).
 */
export function useHasProof(clubSlug: string): boolean {
  const { state } = useSession();
  return !!state.clubs[clubSlug]?.secret;
}
