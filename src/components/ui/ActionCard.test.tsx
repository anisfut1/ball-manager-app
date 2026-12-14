import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Text } from "react-native";
import { ActionCard } from "./ActionCard";

const body = (onInner: () => void) => (
  <Text accessibilityRole="button" onPress={onInner}>
    Répondre
  </Text>
);

describe("ActionCard", () => {
  it("par défaut (head) : seul l'en-tête réagit, le contenu garde ses boutons", async () => {
    const onPress = jest.fn();
    const inner = jest.fn();
    await render(<ActionCard eyebrow="LINA" title="Entraînement" onPress={onPress}>{body(inner)}</ActionCard>);
    await fireEvent.press(screen.getByText("Entraînement"));
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText("Répondre"));
    expect(inner).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("par défaut : seul l'en-tête est dans la zone cliquable, le contenu est à côté", async () => {
    await render(<ActionCard eyebrow="LINA" title="Entraînement" onPress={jest.fn()}><Text>Détail</Text></ActionCard>);
    // `fireEvent` remonte aussi les parents React (prop `onPress` d'ActionCard) : on vérifie donc la structure.
    const button = screen.getByRole("button");
    expect(within(button).getByText("Entraînement")).toBeTruthy();
    expect(within(button).queryByText("Détail")).toBeNull();
  });

  it("card : un appui sur le contenu déclenche onPress, un seul bouton", async () => {
    const onPress = jest.fn();
    await render(<ActionCard eyebrow="CLUB" title="Sondage" pressArea="card" onPress={onPress}><Text>Pour Lina et Adam</Text></ActionCard>);
    await fireEvent.press(screen.getByText("Pour Lina et Adam"));
    await fireEvent.press(screen.getByText("Sondage"));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(within(screen.getByRole("button")).getByText("Pour Lina et Adam")).toBeTruthy();
  });

  it("sans onPress : rien de cliquable, même en mode card", async () => {
    await render(<ActionCard eyebrow="CLUB" title="Sondage" pressArea="card" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
