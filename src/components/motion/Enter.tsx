import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, type StyleProp, type ViewStyle } from "react-native";
import { easeOut, motion } from "@/design";

/**
 * Entrée unique : le bloc monte de 8 px en apparaissant. `index` décale de
 * 30 ms chaque élément d'une liste (cascade), plafonné à 7.
 */
export function Enter({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) return;
      if (reduced) {
        progress.setValue(1);
        return;
      }
      Animated.timing(progress, { toValue: 1, duration: motion.slow, delay: Math.min(index, 7) * 30, easing: easeOut, useNativeDriver: true }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [index, progress]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
