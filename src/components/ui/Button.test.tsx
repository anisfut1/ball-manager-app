import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { TOUCH_TARGET } from "@/design";
import { Button } from "./Button";

describe("Button : comportement", () => {
  it("expose son libellé, son rôle et réagit au toucher", async () => {
    const onPress = jest.fn();
    await render(<Button label="Demander un autre créneau" onPress={onPress} />);
    expect(screen.getByText("Demander un autre créneau")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Demander un autre créneau" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ne réagit pas quand il est désactivé", async () => {
    const onPress = jest.fn();
    await render(<Button label="Envoyer" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("remplace le libellé par un indicateur pendant le chargement", async () => {
    const onPress = jest.fn();
    await render(<Button label="Envoyer" loading onPress={onPress} />);
    expect(screen.queryByText("Envoyer")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Envoyer" }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Button : libellé long (US-01)", () => {
  const SENTINEL = "Libellé sentinelle de soixante caractères pour deux lignes !";

  it("tient sur deux lignes au plus, centré, et peut rétrécir dans sa ligne", async () => {
    expect(SENTINEL).toHaveLength(60);
    await render(<Button label={SENTINEL} />);
    const text = screen.getByText(SENTINEL);
    expect(text.props.numberOfLines).toBe(2);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({ flexShrink: 1, textAlign: "center" });
  });

  it("garde le libellé complet, le rôle et le libellé d'accessibilité", async () => {
    await render(<Button label={SENTINEL} />);
    expect(screen.getByRole("button", { name: SENTINEL }).props.accessibilityLabel).toBe(SENTINEL);
    expect(screen.getByText(SENTINEL)).toBeTruthy();
  });
});

describe("Button : marge verticale (US-01)", () => {
  const styleOf = (name: string) => StyleSheet.flatten(screen.getByRole("button", { name }).props.style);

  it("garde le texte à 8 des bords, avec la hauteur minimale tactile", async () => {
    await render(<Button label="Envoyer" />);
    expect(styleOf("Envoyer")).toMatchObject({ paddingVertical: 8, minHeight: TOUCH_TARGET });
  });

  it("garde une hauteur minimale de 48 en grande taille", async () => {
    await render(<Button label="Envoyer" size="lg" />);
    expect(styleOf("Envoyer")).toMatchObject({ paddingVertical: 8, minHeight: 48 });
  });
});
