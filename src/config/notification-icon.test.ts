import { readFileSync } from "fs";
import { resolve } from "path";
import type { ConfigContext } from "expo/config";
import appConfig from "../../app.config";
import { contrastRatio, FALLBACK_ACCENT } from "@/design/accent";

/** Icône et couleur des notifications Android. */
const plugin = () => {
  const entry = appConfig({ config: {} } as ConfigContext).plugins?.find((p) => Array.isArray(p) && p[0] === "expo-notifications");
  return (Array.isArray(entry) ? entry[1] : {}) as { icon?: string; color?: string; defaultChannel?: string };
};

describe("notifications Android — configuration", () => {
  it("canal par défaut : Vie du club", () => {
    expect(plugin().defaultChannel).toBe("vie-du-club");
  });

  it("icône dédiée de 96×96, avec transparence", () => {
    const png = readFileSync(resolve(__dirname, "../..", plugin().icon ?? ""));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([96, 96]);
    expect(png[25]).toBe(6); // PNG « RGBA »
  });

  it("couleur d'accent du thème, visible sur un volet clair comme sombre (3:1)", () => {
    expect(plugin().color).toBe(FALLBACK_ACCENT);
    for (const shade of ["#FFFFFF", "#1F1F1F", "#000000"]) expect(contrastRatio(FALLBACK_ACCENT, shade)).toBeGreaterThanOrEqual(3);
  });
});
