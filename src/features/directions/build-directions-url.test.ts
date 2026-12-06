import { buildDirectionsUrl, type DirectionsApp } from "./build-directions-url";

const APPS: DirectionsApp[] = ["apple", "google", "waze"];
const SETE = "12 rue Paul Valéry, 34200 Sète";
const SETE_ENC = "12%20rue%20Paul%20Val%C3%A9ry%2C%2034200%20S%C3%A8te";

describe("buildDirectionsUrl", () => {
  it.each([
    ["apple", `https://maps.apple.com/?daddr=${SETE_ENC}`],
    ["google", `https://www.google.com/maps/dir/?api=1&destination=${SETE_ENC}`],
    ["waze", `https://waze.com/ul?q=${SETE_ENC}&navigate=yes`],
  ] as const)("construit l'URL %s", (app, expected) => {
    expect(buildDirectionsUrl(app, SETE)).toBe(expected);
  });

  it.each([
    ["apple", "daddr"],
    ["google", "destination"],
    ["waze", "q"],
  ] as const)("encode les caractères réservés (%s)", (app, param) => {
    const address = "Gymnase de l'Île, 12 rue d’Agde #2 & Co";
    const value = new RegExp(`[?&]${param}=([^&]*)`).exec(buildDirectionsUrl(app, address)!)![1]!;
    expect(value).not.toMatch(/['’,#& ]/);
    expect(decodeURIComponent(value)).toBe(address);
  });

  it.each(APPS)("nettoie les espaces (%s)", (app) => {
    expect(buildDirectionsUrl(app, "  12   rue  X  ")).toContain("=12%20rue%20X");
  });

  it.each(APPS)("rend null sans adresse (%s)", (app) => {
    for (const address of [null, undefined, "", "   "]) expect(buildDirectionsUrl(app, address)).toBeNull();
  });
});
