import { Component } from "react";
import { View, type ScrollViewProps } from "react-native";

/**
 * Remplace `ScrollView` en test : le simulacre de React Native ignore `innerViewRef`,
 * or le code mesure la position d'un champ par rapport au contenu défilant.
 */
export default class ScrollViewProbe extends Component<ScrollViewProps> {
  static scrollTo = jest.fn();
  scrollTo = ScrollViewProbe.scrollTo;

  override render() {
    return (
      <View testID="scroll-view" onLayout={this.props.onLayout}>
        <View ref={this.props.innerViewRef}>{this.props.children}</View>
      </View>
    );
  }
}
