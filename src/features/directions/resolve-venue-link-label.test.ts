import { resolveVenueLinkLabel } from "./resolve-venue-link-label";

const LABEL = "SENTINELLE-LIBELLE";
const ADDRESS = "SENTINELLE-ADRESSE 1 rue X";

describe("resolveVenueLinkLabel", () => {
  it("garde le libellé quand il existe", () => {
    expect(resolveVenueLinkLabel(LABEL, ADDRESS)).toBe(LABEL);
  });

  it.each([null, undefined, "", "   "])("affiche l'adresse sans libellé (%p)", (label) => {
    expect(resolveVenueLinkLabel(label, "  SENTINELLE-ADRESSE   1 rue X ")).toBe(ADDRESS);
  });

  it.each([null, undefined, "", "   "])("pas de lien sans adresse (%p)", (address) => {
    expect(resolveVenueLinkLabel(LABEL, address)).toBeNull();
    expect(resolveVenueLinkLabel(null, address)).toBeNull();
  });
});
