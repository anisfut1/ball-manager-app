import { View, type KeyboardAvoidingViewProps } from "react-native";

/**
 * Remplace `KeyboardAvoidingView` en test : le vrai composant ne rend qu'une `View`,
 * où `behavior` n'est plus visible. Ici la propriété reste lisible sur l'élément.
 */
export default function KeyboardAvoidingViewProbe(props: KeyboardAvoidingViewProps) {
  return <View testID="keyboard-avoiding-view" {...props} />;
}
