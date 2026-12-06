export type DirectionsApp = "apple" | "google" | "waze";

const URLS: Record<DirectionsApp, (destination: string) => string> = {
  apple: (d) => `https://maps.apple.com/?daddr=${d}`,
  google: (d) => `https://www.google.com/maps/dir/?api=1&destination=${d}`,
  waze: (d) => `https://waze.com/ul?q=${d}&navigate=yes`,
};

/** Adresse nettoyée (espaces superflus retirés), ou null s'il n'y a rien à afficher. */
export function cleanAddress(address: string | null | undefined): string | null {
  return address?.replace(/\s+/g, " ").trim() || null;
}

/** URL https d'itinéraire vers une adresse texte : jamais le nom du gymnase ni le libellé FFBB. */
export function buildDirectionsUrl(app: DirectionsApp, address: string | null | undefined): string | null {
  const cleaned = cleanAddress(address);
  // encodeURIComponent laisse l'apostrophe telle quelle : on l'encode aussi.
  return cleaned ? URLS[app](encodeURIComponent(cleaned).replace(/'/g, "%27")) : null;
}
