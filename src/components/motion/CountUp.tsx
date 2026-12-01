import { useEffect, useRef, useState, type ComponentProps } from "react";
import { AccessibilityInfo } from "react-native";
import { AppText } from "@/components/ui/AppText";

/** Réglage « réduire les animations », lu une fois puis suivi. En test : pas d'animation. */
let reduceMotion = process.env.NODE_ENV === "test";
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => (reduceMotion = reduceMotion || v));
AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => (reduceMotion = v));

/** Un chiffre qui arrive se compte, de 0 à sa valeur, en 600 ms. */
export function CountUp({ value, duration = 600, ...text }: { value: number; duration?: number } & Omit<ComponentProps<typeof AppText>, "children">) {
  const [shown, setShown] = useState(() => (reduceMotion ? value : 0));
  const from = useRef<number>(reduceMotion ? value : 0);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (reduceMotion || start === value) {
      setShown(value);
      return;
    }
    let frame = 0;
    const t0 = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / duration);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return (
    <AppText accessibilityLabel={String(value)} {...text}>
      {shown}
    </AppText>
  );
}
