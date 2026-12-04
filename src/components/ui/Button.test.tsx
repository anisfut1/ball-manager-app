import { fireEvent, render, screen } from "@testing-library/react-native";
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
