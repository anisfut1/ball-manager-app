import { useState, type ReactNode } from "react";
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { easeOut, motion, springs } from "@/design";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Pression physique : l'élément s'enfonce (0,95) sous le doigt et revient
 * en rebond. Optionnellement un petit retour haptique. Transform seulement,
 * sur le thread natif.
 */
export function PressableScale({ children, style, haptic = false, scaleTo = 0.95, onPressIn, onPressOut, onPress, ...props }: Omit<PressableProps, "style" | "children"> & { children: ReactNode; style?: StyleProp<ViewStyle>; haptic?: boolean; scaleTo?: number }) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (value: number, duration: number) => Animated.timing(scale, { toValue: value, duration, easing: easeOut, useNativeDriver: true }).start();
  return (
    <AnimatedPressable
      {...props}
      onPress={(e) => {
        if (haptic) void Haptics.selectionAsync().catch(() => undefined);
        onPress?.(e);
      }}
      onPressIn={(e) => {
        to(scaleTo, motion.fast);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(scale, { toValue: 1, ...springs.press, useNativeDriver: true }).start();
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
