import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, type StyleProp, type ViewStyle } from "react-native";
import { easeOut, motion, springs } from "@/design";

/**
 * Entrée unique : le bloc monte de 20 px avec un léger rebond en apparaissant.
 * `index` décale de 55 ms chaque élément d'une liste (cascade), plafonné à 7.
 */
export function Enter({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) return;
      if (reduced) {
        progress.setValue(1);
        fade.setValue(1);
        return;
      }
      const delay = Math.min(index, 7) * 55;
      Animated.parallel([
        Animated.spring(progress, { toValue: 1, delay, ...springs.enter, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: motion.base, delay, easing: easeOut, useNativeDriver: true }),
      ]).start();
    });
    return () => {
      cancelled = true;
    };
  }, [index, progress, fade]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] });
  return <Animated.View style={[style, { opacity: fade, transform: [{ translateY }, { scale }] }]}>{children}</Animated.View>;
}
