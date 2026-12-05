import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SegmentedControl } from "./SegmentedControl";

const OPTIONS = [
  { value: "overview", label: "Vue d'ensemble" },
  { value: "planning", label: "Planning" },
  { value: "roster", label: "Effectif" },
];

describe("SegmentedControl : comportement", () => {
  it("affiche chaque option comme un onglet et marque la sélection", async () => {
    await render(<SegmentedControl options={OPTIONS} value="planning" onChange={jest.fn()} />);
    for (const option of OPTIONS) {
      const selected = option.value === "planning";
      expect(screen.getByRole("tab", { name: option.label, selected })).toBeTruthy();
    }
  });

  it("transmet la valeur de l'option touchée", async () => {
    const onChange = jest.fn();
    await render(<SegmentedControl options={OPTIONS} value="overview" onChange={onChange} />);
    await fireEvent.press(screen.getByRole("tab", { name: "Effectif" }));
    expect(onChange).toHaveBeenCalledWith("roster");
  });
});

describe("SegmentedControl : libellé long (US-01)", () => {
  it("affiche chaque option sur deux lignes au plus, centrée, sans perdre son rôle ni sa sélection", async () => {
    await render(<SegmentedControl options={OPTIONS} value="roster" onChange={jest.fn()} />);
    for (const option of OPTIONS) {
      const text = screen.getByText(option.label);
      expect(text.props.numberOfLines).toBe(2);
      expect(StyleSheet.flatten(text.props.style)).toMatchObject({ textAlign: "center" });
      expect(screen.getByRole("tab", { name: option.label, selected: option.value === "roster" })).toBeTruthy();
    }
  });
});
