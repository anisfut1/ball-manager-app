import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { TeamChip } from "./parts";

describe("TeamChip", () => {
  it("affiche le nom de l'équipe", async () => {
    await render(<TeamChip label="U15F" />);
    expect(screen.getByText("U15F")).toBeTruthy();
  });
});

describe("TeamChip : hauteur (US-02)", () => {
  it("a une hauteur minimale de 24, sans hauteur fixe", async () => {
    await render(<TeamChip label="U15F" />);
    for (const element of [screen.getByText("U15F").parent!]) {
      const style = StyleSheet.flatten(element.props.style);
      expect(style.minHeight).toBe(24);
      expect(style.height).toBeUndefined();
    }
  });
});
