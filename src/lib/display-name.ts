/**
 * Les noms FFBB arrivent en capitales (« OUEST MONTPELLIER METROPOLE BASKET - 1 »).
 * À l'écran, des capitales partout crient : on les remet en casse de titre,
 * sans toucher aux sigles (SO, BC, ASPTT, CTC…) ni aux préfixes d'entente.
 * Un nom déjà en casse mixte est laissé tel quel.
 */
const SMALL = new Set(["de", "du", "des", "la", "le", "les", "et", "en", "sur", "sous", "aux", "au", "d", "l"]);
const ACRONYMS = new Set(["IE", "EN", "SO", "SC", "BC", "AS", "FO", "CTC", "ASPTT", "ASA", "BB", "ES", "US", "UB", "AL", "CA", "JS", "ST", "STE", "MJC", "ASC", "ABC", "CS", "AB", "USA", "OMB", "BCM", "BCO", "BLMA", "ASM", "AGDE"]);
const KEEP_ACRONYM = new Set([...ACRONYMS].filter((w) => w !== "ST" && w !== "STE" && w !== "AGDE"));

function hasLower(value: string): boolean {
  return value !== value.toUpperCase();
}

function titleWord(word: string, index: number): string {
  if (!word) return word;
  if (/^\d+$/.test(word)) return word;
  if (KEEP_ACRONYM.has(word)) return word;
  const lower = word.toLowerCase();
  if (index > 0 && SMALL.has(lower)) return lower;
  // Apostrophes et traits d'union : « D'ARGENT » → « d'Argent », « SAINT-JEAN » → « Saint-Jean »
  return lower
    .split(/([-'’])/)
    .map((part, i, all) => {
      if (part === "-" || part === "'" || part === "’") return part;
      if (i > 0 && (all[i - 1] === "'" || all[i - 1] === "’") && SMALL.has(all[i - 2] ?? "")) return part.charAt(0).toUpperCase() + part.slice(1);
      if (index > 0 && i === 0 && all[1] && (all[1] === "'" || all[1] === "’") && SMALL.has(part)) return part;
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

/** « OUEST MONTPELLIER METROPOLE BASKET - 1 » → « Ouest Montpellier Metropole Basket 1 ». */
export function displayName(raw: string | null | undefined): string {
  if (!raw) return "";
  const value = raw.trim().replace(/\s+/g, " ");
  if (hasLower(value)) return value;
  // « IE - NOM » : préfixe d'entente conservé en tête, séparé par un point médian
  const prefix = value.match(/^(IE|EN|CTC)\s*-\s*/);
  const body = prefix ? value.slice(prefix[0].length) : value;
  // « NOM - 1 » : numéro d'équipe sans tiret
  const named = body.replace(/\s+-\s+(\d+)$/, " $1");
  const words = named.split(" ").map((w, i) => titleWord(w, i));
  const out = words.join(" ");
  return prefix ? `${prefix[1]} · ${out}` : out;
}
