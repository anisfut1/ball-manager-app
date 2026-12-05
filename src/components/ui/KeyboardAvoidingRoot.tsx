import { KeyboardAvoidingView, Platform, type StyleProp, type ViewStyle } from "react-native";
import type { ReactNode } from "react";

/** Conteneur dont le bas remonte au-dessus du clavier sur iOS. Android : le système s'en charge. */
export function KeyboardAvoidingRoot({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={style} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {children}
    </KeyboardAvoidingView>
  );
}
