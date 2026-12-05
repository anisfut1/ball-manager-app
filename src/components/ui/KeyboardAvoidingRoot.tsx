import { KeyboardAvoidingView, Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { useRef, useState, type ReactNode } from "react";

/**
 * Conteneur dont le bas remonte au-dessus du clavier sur iOS. Android : le système s'en charge.
 * Il mesure sa position dans la fenêtre : sous un en-tête, le clavier le recouvre d'autant plus.
 */
export function KeyboardAvoidingRoot({ style, children, onLayout }: { style?: StyleProp<ViewStyle>; children: ReactNode; onLayout?: ViewProps["onLayout"] }) {
  const frame = useRef<View>(null);
  const [offset, setOffset] = useState(0);
  return (
    // `KeyboardAvoidingView` ne donne pas accès à sa vue : on mesure ce cadre, qui occupe la même place.
    <View
      ref={frame}
      collapsable={false}
      style={styles.fill}
      onLayout={(event) => {
        frame.current?.measureInWindow((_x, y) => setOffset(y));
        onLayout?.(event);
      }}
    >
      <KeyboardAvoidingView style={style} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={offset}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
