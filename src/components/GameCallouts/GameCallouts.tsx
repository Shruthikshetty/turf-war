import { useEffect, useState } from "react";
import { Animated, Text, View } from "react-native";
import { styles } from "./GameCallouts.style";

export type CalloutTone = "gold" | "danger" | "cyan";

export interface CalloutItem {
  id: number;
  label: string;
  sublabel?: string;
  tone?: CalloutTone;
}

interface GameCalloutsProps {
  callout: CalloutItem | null;
}

/**
 * Animated floating in-match callout banner for kills, streaks, huge captures,
 * and floating +coins popups. Uses native driver for 60 FPS animations.
 */
export function GameCallouts({ callout }: GameCalloutsProps) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.6));
  const [translateY] = useState(() => new Animated.Value(12));

  useEffect(() => {
    if (!callout) {
      return;
    }

    opacity.setValue(0);
    scale.setValue(0.6);
    translateY.setValue(12);

    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 160,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 160,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(900),
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -26,
          duration: 280,
          useNativeDriver: true,
        }),
      ]),
    ]);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [callout, opacity, scale, translateY]);

  if (!callout) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      <Animated.View
        style={[
          styles.calloutWrap,
          {
            opacity,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        <Text
          style={[
            styles.calloutText,
            callout.tone === "danger" && styles.calloutDanger,
            callout.tone === "cyan" && styles.calloutCyan,
          ]}
        >
          {callout.label}
        </Text>
        {callout.sublabel ? (
          <Text style={styles.coinText}>{callout.sublabel}</Text>
        ) : null}
      </Animated.View>
    </View>
  );
}
