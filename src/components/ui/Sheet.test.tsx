import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "@/design";
import { Sheet } from "./Sheet";

const METRICS = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };

async function renderSheet(onClose = jest.fn()) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Sheet visible title="Titre démo" onClose={onClose}>
        <Text>Contenu démo</Text>
        <TextInput accessibilityLabel="Champ démo" />
      </Sheet>
    </SafeAreaProvider>,
  );
  return onClose;
}

describe("Sheet : comportement", () => {
  it("affiche le titre et le contenu, et se ferme avec « Fermer »", async () => {
    const onClose = await renderSheet();
    expect(screen.getByRole("header", { name: "Titre démo" })).toBeTruthy();
    expect(screen.getByText("Contenu démo")).toBeTruthy();
    expect(screen.getByLabelText("Champ démo")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Fermer" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("garde l'en-tête et le défilement dans un conteneur plein écran sur fond ivoire", async () => {
    await renderSheet();
    let node = screen.getByText("Contenu démo").parent;
    while (node && node.type !== "RCTScrollView") node = node.parent;
    expect(node?.props.keyboardShouldPersistTaps).toBe("handled");
    expect(StyleSheet.flatten(node?.parent?.props.style)).toMatchObject({ flex: 1, backgroundColor: colors.background });
  });
});
