import { useEffect, useRef, useState } from "react";
import { Animated, Text, View } from "react-native";
import { styles } from "./CountdownOverlay.style";

interface CountdownOverlayProps {
  /** Whole seconds remaining in the pre-match countdown (3, 2, 1, or 0). */
  countdownSec: number;
  /** True when the match is actively playing. */
  isPlaying: boolean;
}

/**
 * Animated crisp 3-2-1-GO! pre-match countdown overlay.
 */
export function CountdownOverlay({
  countdownSec,
  isPlaying,
}: CountdownOverlayProps) {
  const [showGo, setShowGo] = useState(false);
  const prevSecRef = useRef(0);
  const [scale] = useState(() => new Animated.Value(0.45));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isPlaying) {
      prevSecRef.current = 0;
      return;
    }

    const prev = prevSecRef.current;
    prevSecRef.current = countdownSec;

    if (countdownSec > 0 && countdownSec !== prev) {
      scale.setValue(0.45);
      opacity.setValue(0);
      const anim = Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 180,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 90,
            useNativeDriver: true,
          }),
          Animated.delay(560),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 240,
            useNativeDriver: true,
          }),
        ]),
      ]);
      anim.start();
      return () => anim.stop();
    }

    if (countdownSec === 0 && prev > 0) {
      scale.setValue(0.5);
      opacity.setValue(0);
      const showTimer = setTimeout(() => setShowGo(true), 0);
      const anim = Animated.parallel([
        Animated.spring(scale, {
          toValue: 1.08,
          friction: 4,
          tension: 200,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 80,
            useNativeDriver: true,
          }),
          Animated.delay(450),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 260,
            useNativeDriver: true,
          }),
        ]),
      ]);
      anim.start(({ finished }) => {
        if (finished) {
          setShowGo(false);
        }
      });
      return () => {
        clearTimeout(showTimer);
        anim.stop();
      };
    }
  }, [countdownSec, isPlaying, opacity, scale]);

  const isGo = isPlaying && countdownSec === 0 && showGo;
  const displayLabel = !isPlaying
    ? null
    : countdownSec > 0
      ? String(countdownSec)
      : showGo
        ? "GO!"
        : null;

  if (!displayLabel) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View
        style={[
          styles.badge,
          {
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <Text style={[styles.text, isGo && styles.goText]}>
          {displayLabel}
        </Text>
      </Animated.View>
    </View>
  );
}
