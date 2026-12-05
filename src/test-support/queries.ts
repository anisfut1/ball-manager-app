/**
 * Tests d'écran : réponses de `useQuery` par première partie de clé, sans réseau.
 * Le fichier de test remplace `useQuery` par `queryResult(queryKey, data)`.
 */
export function queryResult(queryKey: readonly unknown[], data: Record<string, unknown>) {
  const name = String(queryKey[0]);
  return { data: data[name], error: null, isPending: !(name in data), isRefetching: false, refetch: jest.fn() };
}
