import { displayName } from "./display-name";

describe("displayName", () => {
  it("remet les noms FFBB en casse de titre", () => {
    expect(displayName("OUEST MONTPELLIER METROPOLE BASKET - 2")).toBe("Ouest Montpellier Metropole Basket 2");
    expect(displayName("LES LOUPS DU PIC OCCIDENTAL BASKET - 1")).toBe("Les Loups du Pic Occidental Basket 1");
    expect(displayName("GYMNASE MAURICE CLAVEL")).toBe("Gymnase Maurice Clavel");
  });
  it("garde les sigles et le préfixe d'entente", () => {
    expect(displayName("IE - FO PISCENOIS - 1")).toBe("IE · FO Piscenois 1");
    expect(displayName("ASPTT MONTPELLIER - 1")).toBe("ASPTT Montpellier 1");
    expect(displayName("SO CARCASSONNE - 1")).toBe("SO Carcassonne 1");
  });
  it("gère apostrophes et traits d'union", () => {
    expect(displayName("LA CROIX D'ARGENT B MONTPELLIER")).toBe("La Croix d'Argent B Montpellier");
    expect(displayName("ST ANDRE BASKET COEUR D HERAULT")).toBe("St Andre Basket Coeur d Herault");
  });
  it("laisse un nom déjà en casse mixte", () => {
    expect(displayName("Seniors 1 M")).toBe("Seniors 1 M");
    expect(displayName("U11 1 M")).toBe("U11 1 M");
    expect(displayName(null)).toBe("");
  });
});
