import { cleanAddress } from "./build-directions-url";

/** Texte du lien d'itinéraire : le libellé s'il y en a un, sinon l'adresse. Null sans adresse (pas de lien). */
export function resolveVenueLinkLabel(label: string | null | undefined, address: string | null | undefined): string | null {
  const cleaned = cleanAddress(address);
  if (!cleaned) return null;
  return label?.trim() ? label : cleaned;
}
