import { render, screen } from "@testing-library/react-native";
import { Platform, StyleSheet, Text } from "react-native";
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
