import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Screen } from "./Screen";

const child = <Text>Contenu</Text>;
/** Types des composants natifs rendus (le ScrollView natif s'appelle RCTScrollView). */
const hostTypes = () => JSON.stringify(screen.toJSON());

describe("Screen : comportement", () => {
  it("défile par défaut et affiche son contenu", async () => {
    await render(<Screen testID="ecran">{child}</Screen>);
    expect(screen.getByText("Contenu")).toBeTruthy();
    expect(screen.getByTestId("ecran").type).toBe("RCTScrollView");
    expect(screen.getByTestId("ecran").props.refreshControl).toBeUndefined();
  });

  it("propose le tirer-pour-rafraîchir quand onRefresh est fourni", async () => {
    const onRefresh = jest.fn();
    await render(
      <Screen testID="ecran" refreshing={false} onRefresh={onRefresh}>
        {child}
      </Screen>,
    );
    const control = screen.getByTestId("ecran").props.refreshControl;
    expect(control.props.refreshing).toBe(false);
    control.props.onRefresh();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("ne rend aucun ScrollView avec scroll={false}", async () => {
    await render(<Screen scroll={false}>{child}</Screen>);
    expect(screen.getByText("Contenu")).toBeTruthy();
    expect(hostTypes()).not.toContain("ScrollView");
  });
});

describe("Screen : clavier (US-03)", () => {
  it("ajuste son défilement au clavier par défaut", async () => {
    await render(<Screen testID="ecran">{child}</Screen>);
    expect(screen.getByTestId("ecran").props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it("laisse un écran désactiver cet ajustement", async () => {
    await render(
      <Screen testID="ecran" automaticallyAdjustKeyboardInsets={false}>
        {child}
      </Screen>,
    );
    expect(screen.getByTestId("ecran").props.automaticallyAdjustKeyboardInsets).toBe(false);
  });

  it("ne rend toujours aucun ScrollView avec scroll={false}", async () => {
    await render(<Screen scroll={false}>{child}</Screen>);
    expect(hostTypes()).not.toContain("ScrollView");
  });
});
