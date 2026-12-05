import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingRoot } from "./KeyboardAvoidingRoot";

jest.mock("react-native/Libraries/Components/Keyboard/KeyboardAvoidingView", () => jest.requireActual("@/test-support/keyboardAvoidingView"));

afterEach(() => jest.restoreAllMocks());

describe("KeyboardAvoidingRoot", () => {
  it.each([
    ["ios", "padding"],
    ["android", undefined],
  ] as const)("sur %s : behavior = %p, style et contenu transmis", async (os, behavior) => {
    jest.replaceProperty(Platform, "OS", os);
    await render(
      <KeyboardAvoidingRoot style={{ flex: 1 }}>
        <Text>Contenu démo</Text>
      </KeyboardAvoidingRoot>,
    );
    const root = screen.getByTestId("keyboard-avoiding-view");
    expect(root.props.behavior).toBe(behavior);
    expect(StyleSheet.flatten(root.props.style)).toEqual({ flex: 1 });
    expect(screen.getByText("Contenu démo")).toBeTruthy();
  });
});

describe("KeyboardAvoidingRoot : décalage mesuré dans la fenêtre", () => {
  type Measure = (callback: (x: number, y: number, width: number, height: number) => void) => void;
  const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 375, height: 600 } } };

  /** Rend le composant à la position verticale donnée dans la fenêtre, puis déclenche son `onLayout`. */
  async function renderAt(y: number, onLayout?: jest.Mock) {
    jest.spyOn(View.prototype as unknown as { measureInWindow: Measure }, "measureInWindow").mockImplementation((callback) => callback(0, y, 375, 600));
    await render(
      <KeyboardAvoidingRoot onLayout={onLayout}>
        <Text>Contenu démo</Text>
      </KeyboardAvoidingRoot>,
    );
    const root = () => screen.getByTestId("keyboard-avoiding-view");
    expect(root().props.keyboardVerticalOffset).toBe(0);
    await fireEvent(root().parent!, "layout", layout);
    return root();
  }

  it.each([0, 64])("mesure à %p : le décalage du clavier vaut %p", async (y) => {
    expect((await renderAt(y)).props.keyboardVerticalOffset).toBe(y);
  });

  it("appelle aussi le `onLayout` de l'appelant", async () => {
    const onLayout = jest.fn();
    await renderAt(64, onLayout);
    expect(onLayout).toHaveBeenCalledWith(expect.objectContaining(layout));
  });
});
