import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";

/**
 * Shared floating/breathing/tilt animation values used on the lobby hero stage.
 */
export function useLobbyAnimations() {
  const [bobAnim] = useState(() => new Animated.Value(0));
  const [breathAnim] = useState(() => new Animated.Value(1));
  const [logoTiltAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(bobAnim, {
            toValue: -9,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(bobAnim, {
            toValue: 0,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(breathAnim, {
            toValue: 1.04,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(breathAnim, {
            toValue: 0.98,
            duration: 1550,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    const logoLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(logoTiltAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(logoTiltAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    floatLoop.start();
    logoLoop.start();
    return () => {
      floatLoop.stop();
      logoLoop.stop();
    };
  }, [bobAnim, breathAnim, logoTiltAnim]);

  const logoRotate = logoTiltAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["-3.5deg", "-1.5deg"],
  });
  const logoScale = logoTiltAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.035],
  });
  const shadowScale = bobAnim.interpolate({
    inputRange: [-9, 0],
    outputRange: [0.84, 1],
  });
  const shadowOpacity = bobAnim.interpolate({
    inputRange: [-9, 0],
    outputRange: [0.28, 0.55],
  });

  return {
    bobAnim,
    breathAnim,
    logoRotate,
    logoScale,
    shadowScale,
    shadowOpacity,
  };
}
